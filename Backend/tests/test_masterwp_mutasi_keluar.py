from datetime import date, timedelta
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool

from app.core.error_handlers import register_exception_handlers
from sqlalchemy import create_engine, MetaData, Integer
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import (
    AppOtor, JnsHist, MasterFlow, MasterJnsPendapatan, MasterKabKota, MasterKecamatan, MasterKelurahan,
    MasterKabKotaAll, MasterProvinsi, MasterHistory,
    MasterWp, MasterWpData, JnsJr, JnsKendaraan, JnsPlat, JnsTarif, MasterTarif,
    TransPembayaran, TransPendataan, TransPenetapan,
)
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.interfaces.api import masterwp as api


class MutasiKeluarTest(TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
        self.addCleanup(engine.dispose)
        # SQLite needs INTEGER PRIMARY KEY for generated IDs.
        metadata = MetaData()
        history = MasterHistory.__table__.to_metadata(metadata)
        history.c.idhistory.type = Integer()
        history.create(engine)
        for model in (MasterKabKotaAll, MasterProvinsi, MasterWp, MasterWpData, MasterJnsPendapatan, MasterKabKota,
                      MasterKecamatan, MasterKelurahan):
            table = model.__table__.to_metadata(metadata)
            if model in (MasterWp, MasterWpData):
                next(iter(table.primary_key.columns)).type = Integer()
            table.create(engine)
        self.db = Session(engine)
        self.addCleanup(self.db.close)
        self.uc = api.MasterWpUseCase(MasterWpRepositoryImpl(self.db))
        for key, code in enumerate(("4.1.1.01.10.001", "4.1.1.03.10.001"), 1):
            self.db.add(MasterJnsPendapatan(idjnsd=key, kdrek=code, nmjnspendapatan="Test"))

    def vehicle(self, key, account=1, **changes):
        fields = dict(idwp=key, objekbadanno="dg 5.8,89-N/U", namabadan="Test",
                      nopollama="", kdplat="01", idkabkokta=3, insidentil="N",
                      jnskendid="D01", tglstnk=date.today(), sdstnk=date.today(),
                      idklasifikasi="", kendke=1)
        self.db.add(MasterWp(**(fields | changes)))
        self.db.add(MasterWpData(idwpdata=key, idwp=key, idjnsd=account))

    def search(self, plate="DG5889NU", role="adminupt"):
        user = SimpleNamespace(kdgroup=role, idupt=7)
        with (
            patch.object(api.MasterUptUseCase, "get_by_id", return_value=SimpleNamespace(idkabkota=3)),
        ):
            rows = api.get_masterwp_mutasikeluar(
                plate, user, self.db, self.uc
            )
            return [api.MasterWpMutasiKeluarResponse.model_validate(row) for row in rows]

    def test_master_kendaraan_excludes_archives_before_search_count_and_pagination(self):
        for model in (JnsKendaraan, JnsPlat):
            model.__table__.create(self.db.get_bind())
        self.vehicle(1, status="1", insidentil="N")
        self.vehicle(2, status="1", insidentil="0")
        self.vehicle(3, status="0", insidentil="N")
        self.vehicle(456, status="1", insidentil="Y", objekbadanno="456")

        def listing(master=True, **search):
            request = SimpleNamespace(scope={"route": SimpleNamespace(name="get_masterwps")},
                                      query_params={"is_master_kendaraan": str(master), **search})
            with patch.object(api, "can_read_master_across_regions", return_value=True):
                return api.get_masterwps(
                    request, app_user=SimpleNamespace(), uc=self.uc, is_master_kendaraan=master,
                    page=1, limit=1, objekbadanno=None, **search,
                )

        for result in (listing(), listing(namabadan="Test")):
            self.assertEqual(result["total"], 2)
            self.assertEqual([row.idwp for row in result["data"]], [2])
        self.assertEqual(listing(master=False)["total"], 3)

    def test_normalized_partial_search_and_block_labels_for_all_roles(self):
        self.vehicle(1, idklasifikasi=None, insidentil="0")
        self.vehicle(2, idklasifikasi="00", stblokir="1", groupblokir="UPT")
        self.vehicle(3, groupblokir="POL")
        self.db.add(MasterWpData(idwpdata=4, idwp=1, idjnsd=2))
        for role in ("adminupt", "polisi", "adminpol"):
            rows = self.search("5.8,8-9 /n", role)
            self.assertEqual([(r.idwp, r.mutasi, r.blokirby) for r in rows],
                             [(3, "X", "Polisi"), (2, "00", "UPTD"), (1, "X", "-")])
            self.assertIn("dateupdhist", rows[0].model_dump())

    def test_eligibility(self):
        self.vehicle(1)
        for key, changes in enumerate((
            dict(idkabkokta=4), dict(insidentil="Y"), dict(idklasifikasi="03"),
            dict(jnskendid="   "), dict(jnskendid=None), dict(tglstnk=None),
            dict(sdstnk=None), dict(account=2), dict(objekbadanno="DG5888NU"),
        ), 2):
            self.vehicle(key, **changes)
        self.assertEqual([row.idwp for row in self.search()], [1])

    def test_top_ten(self):
        for key in range(1, 13):
            self.vehicle(key)
        self.assertEqual([row.idwp for row in self.search()], list(range(12, 2, -1)))

    def incoming(self):
        client = self.detail_client()
        self.user.kdgroup = "polisi"
        self.db.get(MasterJnsPendapatan, 1).parentid = 1
        transfer = self.police_destination()
        self.vehicle(1, objekbadanno="DG5889NU", idklasifikasi="00", alamat="Asal",
                     idkecamatan=30, idkelurahan=300, idrw=2, idrt=1, tglvaliduptout=date.today())
        self.db.commit()
        result = client.put("/api/v1/masterwp/mutasi/1", json=transfer)
        self.assertEqual(result.status_code, 200, result.text)
        self.user.idkabkota = 4
        patcher = patch.object(api.MasterUptUseCase, "get_by_id", return_value=SimpleNamespace(idkabkota=4))
        patcher.start()
        self.addCleanup(patcher.stop)
        self.simeri = SimpleNamespace(validate_data=lambda *args: {"data": {"objekbadanno": "DG1234AB"}})
        client.app.dependency_overrides[api.get_simeri_usecase] = lambda: self.simeri
        self.path = "/api/v1/masterwp/mutasimasuk"
        self.cancel = dict(idwp=1, objekbadanno="DG 5889 NU")
        self.payload = dict(
            nopollama="DG5889NU", objekbadanno="DG1234AB", namabadan="Pemilik", insidentil="0",
            kdplat="H", idjnsd=1, idkabkokta=4, idkecamatan=40, idkelurahan=400,
            alamat="Tujuan", jnskendid="D01", idmerk=1, tahunbuat=2020, kodebbm="1",
            kdmilik="1", kdguna="1", modelid="1", warna="Hitam", norangka="R1", nomesin="M1",
            cylinder=125, nikpemilik="1234567890123456",
            nobpkb="B1", nostnkb="S1", kendke=1, tglstnk="2025-01-01", sdstnk="2030-01-01",
            tglvalidpolin=date.today().isoformat(), idklasifikasi="71",
        )
        return client

    def test_mutasi_masuk_cancel_pending(self):
        client = self.incoming()
        self.assertTrue(client.get(self.path + "/1").json()["can_cancel"])
        result = client.post(self.path + "/cancel", json=self.cancel)
        self.assertEqual(result.status_code, 200, result.text)
        wp = self.db.get(MasterWp, 1)
        self.assertEqual((wp.idkabkokta, wp.alamat, wp.idkecamatan, wp.idkelurahan, wp.idrw, wp.idrt),
                         (3, "Asal", 30, 300, 2, 1))
        self.assertEqual((wp.idklasifikasi, wp.tglvalidpolout, wp.tglvaliduptout), ("", None, None))
        self.assertEqual(self.db.query(MasterHistory).count(), 0)
        self.assertEqual(client.post(self.path + "/cancel", json=self.cancel).status_code, 404)
        self.db.add(AppOtor(kdgroup="polisi", roleid="03.05."))
        self.db.commit()
        listing = client.get("/api/v1/masterwp/?is_local=true&is_mutasi_masuk=true")
        self.assertEqual(listing.status_code, 200, listing.text)
        self.assertEqual(listing.json()["data"], [])

    def test_mutasi_masuk_search_and_no_history(self):
        client = self.incoming()
        for key, changes in enumerate((dict(idkabkokta=3), dict(idklasifikasi="00"),
                dict(idklasifikasi="04"), dict(tglstnk=None), dict(sdstnk=None), dict(insidentil="Y"),
                dict(jnskendid=" "), dict(account=2)), 2):
            self.vehicle(key, **(dict(idkecamatan=40, idkabkokta=4, idklasifikasi="71") | changes))
        self.db.query(MasterHistory).delete()
        self.db.commit()
        rows = client.get(self.path, params={"objekbadanno": "5.889-n"}).json()
        self.assertEqual([r["idwp"] for r in rows], [1])
        for role in ("polisi", "adminpol"):
            self.user.kdgroup = role
            self.db.add(AppOtor(kdgroup=role, roleid="03.05."))
            self.db.commit()
            listing = client.get("/api/v1/masterwp/?is_local=true&is_mutasi_masuk=true")
            self.assertEqual(listing.status_code, 200, listing.text)
            self.assertEqual([r["idwp"] for r in listing.json()["data"]], [1])
        self.assertEqual(client.get(self.path + "/2").status_code, 404)
        self.assertEqual(client.post(self.path + "/cancel", json=self.cancel).status_code, 409)
        self.assertEqual(self.db.get(MasterWp, 1).objekbadanno, "DG5889NU")
        self.user.kdgroup = "adminupt"
        self.assertEqual(client.get(self.path + "/1").status_code, 200)
        self.assertEqual(client.post(self.path + "/cancel", json=self.cancel).status_code, 403)

    def test_mutasi_masuk_save_and_replay(self):
        client = self.incoming()
        path = self.path + "/1/validasi"
        for invalid in (dict(nikpemilik=None), dict(nostnkb=""), dict(kendke=0), dict(idkabkokta=3), dict(sdstnk=None)):
            self.assertEqual(client.post(path, json=self.payload | invalid).status_code, 422)
        with patch.object(MasterWpRepositoryImpl, "_get_wpdata_revenue_ids", return_value=[1, 2]):
            result = client.post(path, json=self.payload)
        self.assertEqual(result.status_code, 200, result.text)
        old, new = self.db.get(MasterWp, 1), self.db.get(MasterWp, result.json()["idwp"])
        self.assertEqual((old.objekbadanno, old.insidentil, old.idklasifikasi), ("1", "Y", ""))
        self.assertEqual((new.objekbadanno, new.insidentil, new.idklasifikasi, new.validinbypol),
                         ("DG1234AB", "N", "", "test"))
        self.assertEqual(self.db.query(MasterWpData).filter_by(idwp=new.idwp).count(), 2)
        self.assertEqual(self.db.query(MasterHistory).filter_by(idwp=new.idwp).one().kdhist, "ms1")
        self.assertEqual(client.post(path, json=self.payload).status_code, 404)

    def test_mutasi_masuk_blocked_stale_and_duplicate(self):
        client = self.incoming()
        path = self.path + "/1/validasi"
        self.vehicle(9, objekbadanno="DG 1234 AB")
        self.db.commit()
        self.assertEqual(client.post(path, json=self.payload).status_code, 409)
        self.assertEqual(client.post(self.path + "/cancel", json=self.cancel | {"objekbadanno": "DG1234AB"}).status_code, 409)
        self.db.get(MasterWp, 1).groupblokir = "POL"
        self.db.commit()
        self.assertEqual(client.get(self.path + "/1").status_code, 409)
        self.assertEqual(client.post(path, json=self.payload).status_code, 409)
        self.assertEqual(client.post(self.path + "/cancel", json=self.cancel).status_code, 409)
        self.assertEqual(self.db.get(MasterWp, 1).objekbadanno, "DG5889NU")

    def test_mutasi_masuk_check_simeri(self):
        client = self.incoming()
        url = self.path + "/1/nopol?objekbadanno=DG1234AB"
        self.assertEqual(client.get(url).json()["data"]["objekbadanno"], "DG1234AB")
        self.simeri.validate_data = lambda *args: {"data": {"objekbadanno": "DG9999ZZ"}}
        self.assertEqual(client.get(url).status_code, 422)
        self.assertEqual(client.post(self.path + "/1/validasi", json=self.payload).status_code, 422)

    def test_mutasi_masuk_rollback(self):
        client = self.incoming()
        with patch.object(MasterWpRepositoryImpl, "_get_wpdata_revenue_ids", return_value=[1]), patch.object(
            MasterWpRepositoryImpl, "_snapshot", side_effect=IntegrityError("fail", {}, Exception())
        ):
            result = client.post(self.path + "/1/validasi", json=self.payload)
        self.assertEqual(result.status_code, 409, result.text)
        self.assertEqual(self.db.get(MasterWp, 1).objekbadanno, "DG5889NU")
        self.assertEqual(self.db.query(MasterWp).count(), 1)

    def test_mutasi_masuk_list_filters_before_order_and_limit(self):
        client = self.detail_client()
        self.assertEqual(client.get("/api/v1/masterwp/?is_mutasi_masuk=true").status_code, 403)
        self.db.add(AppOtor(kdgroup="adminupt", roleid="03.05."))
        self.db.query(MasterJnsPendapatan).filter(MasterJnsPendapatan.idjnsd == 1).update(
            {MasterJnsPendapatan.parentid: 1}
        )
        self.db.query(MasterJnsPendapatan).filter(MasterJnsPendapatan.idjnsd == 2).update(
            {MasterJnsPendapatan.parentid: 2}
        )
        self.police_destination()
        self.user.idkabkota = 4
        pending = dict(idkabkokta=4, idkecamatan=40, idklasifikasi="71")
        for key in range(1, 13):
            self.vehicle(key, **pending)
        self.vehicle(13, insidentil="0", **pending)
        self.vehicle(14, account=2, **pending)
        self.vehicle(15, idkabkokta=4, idklasifikasi="")
        self.vehicle(16, idkabkokta=4, idklasifikasi="00")
        self.db.commit()

        result = client.get(
            "/api/v1/masterwp/",
            params={"is_local": "true", "is_mutasi_masuk": "true", "limit": 50},
        )

        self.assertEqual(result.status_code, 200, result.text)
        payload = result.json()
        self.assertEqual((payload["total"], payload["page"], payload["limit"]), (10, 1, 10))
        self.assertEqual([row["idwp"] for row in payload["data"]], list(range(12, 2, -1)))
        self.assertEqual(payload["data"][0]["idwpdata"], 12)
        self.assertEqual(payload["data"][0]["parentid"], 1)
        self.assertEqual(payload["data"][0]["koderekening"], "4.1.1.01.10.001")
        self.assertEqual(payload["data"][0]["mutasi"], "71")
        self.assertEqual(payload["data"][0]["blokirby"], "-")
        self.assertTrue(payload["data"][0]["dateupdhist"])

    def test_reject_empty_and_wildcard_search(self):
        for plate in (" .,-/", "%", "_"):
            with self.assertRaises(HTTPException) as error:
                self.search(plate)
            self.assertEqual(error.exception.status_code, 422)

    def detail_client(self):
        AppOtor.__table__.create(self.db.get_bind())
        self.db.add_all([AppOtor(kdgroup=role, roleid="03.06.") for role in ("adminupt", "polisi", "adminpol")])
        for model in (TransPenetapan, TransPembayaran, TransPendataan, JnsKendaraan,
                      JnsJr, MasterTarif, JnsTarif):
            model.__table__.create(self.db.get_bind())
        conn = self.db.connection()
        conn.exec_driver_sql("ALTER TABLE masterjnspendapatan ADD COLUMN pu TEXT DEFAULT 'P'")
        conn.exec_driver_sql("CREATE TABLE jnsplat (kdplat TEXT PRIMARY KEY, plat TEXT)")
        conn.exec_driver_sql("CREATE TABLE jnsgolongan (jnsgolid TEXT, jnskendid TEXT, viewall TEXT)")
        conn.exec_driver_sql("INSERT INTO jnsgolongan VALUES ('10', 'D01', 'N')")
        self.user = SimpleNamespace(kdgroup="adminupt", userid="test", idupt=7, idkabkota=3)
        upt = patch.object(api.MasterUptUseCase, "get_by_id", return_value=SimpleNamespace(idkabkota=3))
        upt.start()
        self.addCleanup(upt.stop)
        app = FastAPI()
        register_exception_handlers(app)
        app.include_router(api.router)
        app.dependency_overrides[api.get_current_appuser] = lambda: self.user
        app.dependency_overrides[api.get_db] = lambda: self.db
        return TestClient(app)

    def assess(self, key, account):
        self.db.add(TransPenetapan(idpenetapan=key, idkohir=key, nokohir=f"K{key}",
                                   idwpdata=account, uruttgl=1, tarifpajak=500,
                                   statbayar="0", status="1"))
        self.db.flush()

    def test_detail_paid_and_unrelated_unpaid(self):
        client = self.detail_client()
        self.vehicle(1, akhirskp=date(2000, 1, 1), groupblokir="POL")
        self.db.add(MasterWpData(idwpdata=2, idwp=1, idjnsd=2))
        self.assess(1, 1)
        self.assess(2, 2)
        self.db.add(TransPembayaran(idbayar=1, idkohir=1, nokohir="K1", nourut=1,
                                    tglbayar=date.today(), jmlbayar=500, jmlbayardenda=0,
                                    transaksi="1", nosspd="1", namapenyetor="Test",
                                    keterangan="", idbend=1))
        self.db.add(TransPendataan(idpendataan=1, idwpdata=2, spt="1", uruttgl=1,
                                  tarifpjk=1, idupt=7, status="1"))
        for role in ("adminupt", "polisi", "adminpol"):
            self.user.kdgroup = role
            result = client.get("/api/v1/masterwp/mutasikeluar/1")
            self.assertEqual(result.status_code, 200, result.text)
            row = result.json()
            self.assertEqual((row["idwpdata"], row["cekdata"], row["pk"]), (1, 1, "01P"))
            self.assertEqual((row["golongan"], row["viewgol"]), ("D01", "N"))
            self.assertEqual(row["blokiroleh"], "Blokir Kepolisian")

    def test_unpaid_after_open_blocks_detail_and_both_submission_paths(self):
        client = self.detail_client()
        self.vehicle(1, objekbadanno="DG5889NU", akhirskp=date(2099, 1, 1))
        path = "/api/v1/masterwp/mutasikeluar"
        self.assertEqual(client.get(path + "/1").status_code, 200)
        self.assess(1, 1)
        result = client.get(path + "/1")
        self.assertEqual(result.status_code, 403)
        self.assertIn("DG5889NU ini masih memiliki data Tunggakan", result.json()["message"])
        today = date.today().isoformat()
        payload = dict(objekbadanno="DG5889NU", tglvalidasi=today, idkabkota=None,
                       idkecamatan=None, idkelurahan=None)
        self.assertEqual(client.post(path + "/validasi", json=payload).status_code, 403)
        for role, field in (("adminupt", "tglvaliduptout"), ("polisi", "tglvalidpolout")):
            self.user.kdgroup = role
            result = client.put("/api/v1/masterwp/mutasi/1", json={field: today})
            self.assertEqual(result.status_code, 403)
            self.assertIn("Tunggakan", result.json()["message"])

    def test_detail_scope_and_missing_pkb(self):
        client = self.detail_client()
        self.vehicle(1, idkabkokta=4)
        self.vehicle(2, account=2)
        path = "/api/v1/masterwp/mutasikeluar/"
        for key in ("1", "2", "3"):
            self.assertEqual(client.get(path + key).status_code, 404)
        self.user.kdgroup = "other"
        self.assertEqual(client.get(path + "1").status_code, 403)

    def test_expired_skp_without_unpaid_assessment_can_be_validated(self):
        client = self.detail_client()
        self.vehicle(1, akhirskp=date(2000, 1, 1), stblokir="0")
        today = date.today().isoformat()
        result = client.put("/api/v1/masterwp/mutasi/1", json={"tglvaliduptout": today})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["validoutbyupt"], "test")

    def test_second_pkb_account_also_blocks_generic_validation_updates(self):
        client = self.detail_client()
        self.vehicle(1)
        self.db.add(MasterWpData(idwpdata=2, idwp=1, idjnsd=1))
        self.assess(1, 2)
        self.assertEqual(client.get("/api/v1/masterwp/mutasikeluar/1").status_code, 403)
        for submit in (client.put, client.patch):
            result = submit("/api/v1/masterwp/1", json={"tglvaliduptout": date.today().isoformat()})
            self.assertEqual(result.status_code, 403)
            self.assertIn("Tunggakan", result.json()["message"])

    def test_upt_approval_cancel_and_repeated_requests(self):
        client = self.detail_client()
        self.vehicle(1, idklasifikasi=None, groupblokir="", stblokir="0", keteblokir="")
        path = "/api/v1/masterwp/mutasikeluar/1"
        approve = path + "/validasi-upt"
        cancel = path + "/hapus-validasi-upt"
        self.assertEqual(client.post(cancel).status_code, 409)
        response = client.post(approve, json={"updated_by": "spoof", "namabadan": "other"})
        self.assertEqual(response.status_code, 200, response.text)
        row = response.json()
        self.assertEqual(row["idklasifikasi"], "00")
        self.assertEqual(row["validoutbyupt"], "test")
        self.assertEqual(row["updated_by"], "test")
        self.assertTrue(row["tglvaliduptout"])
        self.assertEqual(row["namabadan"], "Test")
        self.assertEqual(client.post(approve).status_code, 409)
        self.user.userid = "another"
        row = client.post(cancel).json()
        self.assertEqual(row["idklasifikasi"], "")
        self.assertIsNone(row["tglvaliduptout"])
        self.assertIsNone(row["validoutbyupt"])
        self.assertEqual(row["updated_by"], "another")
        self.assertEqual(client.post(cancel).status_code, 409)

    def test_upt_legacy_form_cannot_edit_vehicle_or_accounts(self):
        client = self.detail_client()
        self.vehicle(1, idjnsd=1, alamat="Old address")
        payload = dict(tglvaliduptout="2000-01-01", validoutbyupt="spoof", updated_by="spoof",
                       idjnsd=2, alamat="New address", idkabkokta=5, idklasifikasi="03")
        result = client.put("/api/v1/masterwp/mutasi/1", json=payload)
        self.assertEqual(result.status_code, 200, result.text)
        row = result.json()
        self.assertEqual((row["idjnsd"], row["alamat"], row["idkabkokta"]), (1, "Old address", 3))
        self.assertEqual(row["idklasifikasi"], "00")
        self.assertNotEqual(row["tglvaliduptout"], "2000-01-01")
        self.assertEqual(row["updated_by"], "test")
        self.assertEqual(self.db.get(MasterWpData, 1).idjnsd, 1)
        for changes in ({"idklasifikasi": ""}, {"tglvaliduptout": None}, {"validoutbyupt": "fake"}):
            self.assertEqual(client.patch("/api/v1/masterwp/1", json=changes).status_code, 403)

    def test_upt_rechecks_scope_payment_blocks_and_police_completion(self):
        client = self.detail_client()
        path = "/api/v1/masterwp/mutasikeluar"
        for key, changes in enumerate((
            dict(stblokir="1"), dict(tglhapus=date.today()), dict(groupblokir="UPT"),
            dict(tglblokir=date.today()), dict(idklasifikasi="03"), dict(insidentil="Y"),
            dict(tglstnk=None), dict(sdstnk=None), dict(jnskendid=" "),
        ), 1):
            self.vehicle(key, **changes)
            self.assertEqual(client.post(f"{path}/{key}/validasi-upt").status_code, 403)
        self.vehicle(10, idkabkokta=4)
        self.vehicle(11, idklasifikasi="00", tglvalidpolout=date.today())
        self.vehicle(12, idklasifikasi="00")
        self.assess(1, 12)
        self.assertEqual(client.post(path + "/10/validasi-upt").status_code, 404)
        for key in (11, 12):
            self.assertEqual(client.post(f"{path}/{key}/hapus-validasi-upt").status_code, 403)
            self.assertEqual(self.db.get(MasterWp, key).idklasifikasi, "00")
        self.user.kdgroup = "polisi"
        self.assertEqual(client.post(path + "/10/validasi-upt").status_code, 403)
        self.assertEqual(client.post(path + "/11/hapus-validasi-upt").status_code, 403)

    def police_destination(self):
        self.db.add(MasterProvinsi(idprovinsi=32, kdprovinsi="82", nmprovinsi="Maluku Utara", status="1"))
        self.db.add(MasterProvinsi(idprovinsi=31, kdprovinsi="81", nmprovinsi="Maluku", status="1"))
        # Intentional overlap with the local destination ID.
        self.db.add(MasterKabKotaAll(idkabkotaall=4, idprovinsi=31, kdkabkota="8171",
                                    nmkabkota="Kota Ambon", status="1"))
        self.db.add(MasterKabKota(idkabkota=3, idprovinsi=32, nmkabkota="Asal", akronim="A",
                                  ibukota="Test", status="1", bpkbid="01"))
        self.db.add(MasterKabKota(idkabkota=4, idprovinsi=32, nmkabkota="Tujuan", akronim="T",
                                  ibukota="Test", status="1", bpkbid="01"))
        self.db.add(MasterKecamatan(idkecamatan=40, idkabkota=4, nmkecamatan="Test", kdkecamatan="71.01.",
                                    alamat="Test", telepon="-", status="1"))
        self.db.add(MasterKelurahan(idkelurahan=400, idkecamatan=40, nmkelurahan="Test",
                                    alamat="Test", telepon="-", status="1"))
        return dict(idkabkokta=4, idkecamatan=40, idkelurahan=400, tglvalidpolout=date.today().isoformat(),
                    namapemilik="Pemilik Baru", alamat="Alamat Baru")

    def test_police_need_current_upt_approval(self):
        client = self.detail_client()
        self.vehicle(1)
        path = "/api/v1/masterwp/mutasikeluar/1"
        police_path = "/api/v1/masterwp/mutasi/1"
        payload = self.police_destination()
        self.user.kdgroup = "polisi"
        self.assertEqual(client.put(police_path, json=payload).status_code, 409)
        self.user.kdgroup = "adminupt"
        self.assertEqual(client.post(path + "/validasi-upt").status_code, 200)
        self.assertEqual(client.post(path + "/hapus-validasi-upt").status_code, 200)
        self.user.kdgroup = "polisi"
        self.assertEqual(client.put(police_path, json=payload).status_code, 409)
        self.user.kdgroup = "adminupt"
        self.assertEqual(client.post(path + "/validasi-upt").status_code, 200)
        self.user.kdgroup = "polisi"
        result = client.put(police_path, json=payload)
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["idkabkokta"], 4)
        self.user.kdgroup = "adminupt"
        self.user.idkabkota = 4
        self.assertEqual(client.patch("/api/v1/masterwp/1", json={"tglvalidpolout": None}).status_code, 403)
        self.assertEqual(client.post(path + "/hapus-validasi-upt").status_code, 404)

    def test_police_search_includes_pending_but_processing_requires_approval(self):
        client = self.detail_client()
        self.vehicle(1, idklasifikasi=None, insidentil="0")
        self.vehicle(2, idklasifikasi="00")
        self.vehicle(3, idkabkokta=4)
        self.vehicle(4, idklasifikasi="03", tglvaliduptout=date.today())
        for role in ("polisi", "adminpol"):
            self.user.kdgroup = role
            result = client.get("/api/v1/masterwp/mutasikeluar", params={"objekbadanno": "dg5889nu"})
            self.assertEqual(result.status_code, 200, result.text)
            self.assertEqual([(row["idwp"], row["mutasi"]) for row in result.json()],
                             [(2, "00"), (1, "X")])
            self.assertEqual(client.get("/api/v1/masterwp/mutasikeluar/1").status_code, 200)
            save = client.put("/api/v1/masterwp/mutasi/1", json={"tglvalidpolout": date.today().isoformat()})
            self.assertEqual(save.status_code, 409)

    def test_invalid_kendke_blocks_upt_before_save_and_on_all_approval_routes(self):
        client = self.detail_client()
        path = "/api/v1/masterwp/mutasikeluar"
        today = date.today().isoformat()
        for key, value in enumerate((0, None, -1), 1):
            plate = f"DG{key}NU"
            self.vehicle(key, kendke=value, objekbadanno=plate)
            detail = client.get(f"{path}/{key}")
            self.assertIn("Kendaraan Ke", detail.json()["mutasi_restriction"])
            for response in (
                client.post(f"{path}/{key}/validasi-upt"),
                client.post(path + "/validasi", json=dict(
                    objekbadanno=plate, tglvalidasi=today, idkabkota=None,
                    idkecamatan=None, idkelurahan=None,
                )),
                client.put(f"/api/v1/masterwp/mutasi/{key}", json={"tglvaliduptout": today, "kendke": 1}),
            ):
                self.assertEqual(response.status_code, 403, response.text)
                self.assertIn("Kendaraan Ke", response.json()["message"])
            wp = self.db.get(MasterWp, key)
            self.assertEqual((wp.idklasifikasi, wp.tglvaliduptout, wp.kendke), ("", None, value))

    def test_upt_rechecks_kendke_after_opening_detail(self):
        client = self.detail_client()
        self.vehicle(1)
        path = "/api/v1/masterwp/mutasikeluar/1"
        self.assertIsNone(client.get(path).json()["mutasi_restriction"])
        self.db.get(MasterWp, 1).kendke = 0
        self.db.commit()
        self.assertEqual(client.post(path + "/validasi-upt").status_code, 403)
        self.assertEqual(client.patch("/api/v1/masterwp/1", json={"kendke": 2}).status_code, 200)
        self.assertEqual(client.post(path + "/validasi-upt").status_code, 200)

    def test_invalid_kendke_after_approval_can_be_corrected_or_cancelled(self):
        client = self.detail_client()
        for key in (1, 2):
            self.vehicle(key, kendke=0, idklasifikasi="00", tglvaliduptout=date.today(), validoutbyupt="upt")
        path = "/api/v1/masterwp/mutasikeluar"
        self.assertIsNone(client.get(path + "/1").json()["mutasi_restriction"])
        self.assertEqual(client.post(path + "/2/hapus-validasi-upt").status_code, 200)
        self.user.kdgroup = "polisi"
        self.assertIn("Kendaraan Ke", client.get(path + "/1").json()["mutasi_restriction"])
        payload = self.police_destination() | {"kendke": 0}
        self.assertEqual(client.put("/api/v1/masterwp/mutasi/1", json=payload).status_code, 403)
        self.user.kdgroup = "adminupt"
        result = client.patch("/api/v1/masterwp/1", json={"kendke": 2, "idklasifikasi": "00"})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["validoutbyupt"], "upt")
        self.assertEqual(result.json()["idklasifikasi"], "00")
        self.user.kdgroup = "polisi"
        self.assertIsNone(client.get(path + "/1").json()["mutasi_restriction"])
        result = client.put("/api/v1/masterwp/mutasi/1", json=payload)
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(result.json()["kendke"], 2)

    def test_same_area_rejected_on_every_police_save_path(self):
        client = self.detail_client()
        self.vehicle(1, idklasifikasi="00", objekbadanno="DG5889NU", tglvaliduptout=date.today())
        expected = "Gunakan Menu Master Kendaraan untuk pengeditan Alamat dalam Kabupaten/Kota yang sama"
        today = date.today().isoformat()
        for role in ("polisi", "adminpol"):
            self.user.kdgroup = role
            for area in (3, "03"):
                payload = dict(idkabkokta=area, idkecamatan=31, idkelurahan=312,
                               alamat="Must not persist", tglvalidpolout=today)
                for result in (
                    client.put("/api/v1/masterwp/mutasi/1/", json=payload),
                    client.put("/api/v1/masterwp/1", json=payload),
                    client.patch("/api/v1/masterwp/1", json=payload),
                    client.post("/api/v1/masterwp/mutasikeluar/validasi", json=dict(
                        objekbadanno="DG5889NU", tglvalidasi=today, idkabkota=area,
                        idkecamatan=31, idkelurahan=312,
                    )),
                ):
                    self.assertEqual(result.status_code, 422, result.text)
                    self.assertEqual(result.json()["message"], expected)
        wp = self.db.get(MasterWp, 1)
        self.assertEqual((wp.idkabkokta, wp.idklasifikasi), (3, "00"))
        self.assertIsNone(wp.tglvalidpolout)
        self.assertIsNone(wp.alamat)

    def test_police_destination_must_be_complete_and_consistent(self):
        client = self.detail_client()
        self.vehicle(1, idklasifikasi="00", idkecamatan=30, idkelurahan=300)
        self.user.kdgroup = "adminpol"
        payload = self.police_destination()
        path = "/api/v1/masterwp/mutasi/1"
        for invalid in (dict(idkabkokta=None), dict(idkecamatan=None), dict(idkelurahan=None),
                        dict(idkabkokta=5), dict(idkecamatan=30), dict(idkelurahan=300),
                        dict(tglvalidpolout=None)):
            result = client.put(path, json=payload | invalid)
            self.assertEqual(result.status_code, 422, result.text)
            self.assertIsNone(self.db.get(MasterWp, 1).tglvalidpolout)
        result = client.put(path, json=payload)
        self.assertEqual(result.status_code, 200, result.text)
        row = result.json()
        self.assertEqual((row["idkabkokta"], row["idkecamatan"], row["idkelurahan"]), (4, 40, 400))
        self.assertEqual(row["idklasifikasi"], "71")
        history = self.db.query(MasterHistory).one()
        self.assertEqual((history.kdhist, history.idkabkokta, history.idklasifikasi), ("mk1", 3, "00"))

    def test_external_destinations_and_history(self):
        client = self.detail_client()
        self.police_destination()
        self.vehicle(22, objekbadanno="DG1234XX", namapemilik="Asal", alamat="Alamat Asal",
                     idklasifikasi="00", idkecamatan=30, idkelurahan=300, idrw=3, idrt=5,
                     awalskp=date.today(), akhirskp=date.today())
        path = "/api/v1/masterwp/mutasikeluar/tujuan"
        self.assertEqual(client.get(path).status_code, 200)
        self.user.kdgroup = "polisi"
        options = client.get(path).json()
        self.assertEqual([(r["idkabkota"], r["idkabkotaall"], r["luar_provinsi"]) for r in options],
                         [(3, None, False), (4, None, False), (None, 4, True)])
        result = client.put("/api/v1/masterwp/mutasi/22", json=dict(
            idkabkotaall=4, tglvalidpolout=date.today().isoformat(),
            namapemilik=" Baru ", alamat=" Ambon ", objekbadanno="SPOOF", updated_by="spoof",
        ))
        self.assertEqual(result.status_code, 200, result.text)
        row = result.json()
        self.assertEqual((row["idwp"], row["objekbadanno"], row["insidentil"]), (22, "22", "Y"))
        self.assertIsNone(row["idkabkokta"])
        self.assertEqual((row["idkabkotaall"], row["namapemilik"], row["alamat"]), (4, "Baru", "Ambon"))
        self.assertEqual((row["idkecamatan"], row["idkelurahan"], row["idrw"], row["idrt"]), (None,) * 4)
        self.assertEqual((row["validoutbypol"], row["updated_by"]), ("test", "test"))
        history = self.db.query(MasterHistory).one()
        self.assertEqual((history.kdhist, history.objekbadanno, history.idkabkokta), ("mk2", "DG1234XX", 3))
        self.assertEqual((history.namapemilik, history.alamat, history.userupdhist), ("Asal", "Alamat Asal", "test"))

    def test_external_tax_period_and_destination_owner_required(self):
        client = self.detail_client()
        self.police_destination()
        self.user.kdgroup = "adminpol"
        today = date.today()
        payload = dict(idkabkotaall="4", tglvalidasi=today.isoformat(), namapemilik="Baru", alamat="Ambon")
        path = "/api/v1/masterwp/mutasikeluar/validasi"
        for key, end in enumerate((None, today - timedelta(days=1), today), 1):
            self.vehicle(key, objekbadanno=f"DG{key}XX", idklasifikasi="00",
                         awalskp=today - timedelta(days=180), akhirskp=end)
            payload["objekbadanno"] = f"DG{key}XX"
            if end != today:
                self.assertEqual(client.post(path, json=payload).status_code, 422)
        for invalid in ({"alamat": " - "}, {"namapemilik": ""}):
            self.assertEqual(client.post(path, json=payload | invalid).status_code, 422)
        self.assertEqual(self.db.query(MasterHistory).count(), 0)
        self.assertEqual(client.post(path, json=payload).status_code, 200)
        self.assertEqual(self.db.query(MasterHistory).one().kdhist, "mk2")

    def test_failed_history_insert_rolls_back_police_move(self):
        client = self.detail_client()
        payload = self.police_destination()
        self.vehicle(1, idklasifikasi="00", objekbadanno="DG1AA")
        self.db.commit()
        self.db.connection().exec_driver_sql(
            "CREATE TRIGGER reject_history BEFORE INSERT ON masterhistory "
            "BEGIN SELECT RAISE(ABORT, 'test failure'); END"
        )
        self.user.kdgroup = "polisi"
        with self.assertRaises(IntegrityError):
            client.put("/api/v1/masterwp/mutasi/1", json=payload)
        vehicle = self.db.get(MasterWp, 1)
        self.assertEqual((vehicle.idkabkokta, vehicle.tglvalidpolout, vehicle.idklasifikasi), (3, None, "00"))
        self.assertEqual(self.db.query(MasterHistory).count(), 0)

    def test_external_reference_rejects_mixed_inactive_and_local_targets(self):
        client = self.detail_client()
        self.police_destination()
        self.user.kdgroup = "polisi"
        self.vehicle(1, idklasifikasi="00", awalskp=date.today(), akhirskp=date.today())
        self.db.add(MasterKabKotaAll(idkabkotaall=5, idprovinsi=32, nmkabkota="Local", status="1"))
        self.db.add(MasterKabKotaAll(idkabkotaall=6, idprovinsi=31, nmkabkota="Inactive", status="0"))
        payload = dict(idkabkotaall=4, namapemilik="Test", alamat="Ambon", tglvalidpolout=date.today().isoformat())
        for invalid in ({"idkabkokta": 4}, {"idkecamatan": 40}, {"idkelurahan": 400},
                        {"idkabkotaall": 5}, {"idkabkotaall": 6}, {"idkabkotaall": 999}):
            result = client.put("/api/v1/masterwp/mutasi/1", json=payload | invalid)
            self.assertEqual(result.status_code, 422, result.text)
        self.assertEqual(self.db.query(MasterHistory).count(), 0)
        self.assertIsNone(self.db.get(MasterWp, 1).idkabkotaall)

    def test_master_list_includes_names_and_preserves_unmatched_codes(self):
        client = self.detail_client()
        self.db.add(JnsKendaraan(jnskendid="D01", jnskend="Sedan", katid="D"))
        self.db.connection().exec_driver_sql("INSERT INTO jnsplat VALUES ('01', 'Hitam')")
        self.vehicle(1, status="1")
        self.vehicle(2, status="1", jnskendid="X99", kdplat="99")
        self.db.commit()

        response = client.get("/api/v1/masterwp/")
        self.assertEqual(response.status_code, 200)
        rows = response.json()["data"]
        self.assertCountEqual(
            [(r["jnskendid"], r["jnskend"], r["kdplat"], r["plat"]) for r in rows],
            [("D01", "Sedan", "01", "Hitam"), ("X99", None, "99", None)],
        )

    def test_adminpol_cross_region_access_is_only_for_blocking(self):
        client = self.detail_client()
        self.vehicle(1, status="1", stblokir="0")
        self.vehicle(2, status="1", stblokir="1", groupblokir="UPT")
        self.db.commit()
        self.user.idkabkota = 4
        base = "/api/v1/masterwp"
        path = base + "/blokir"
        block = {"tglblokir": date.today().isoformat(), "keteblokir": "Pemeriksaan"}
        for role in ("polisi", "adminupt", "penagihan"):
            self.user.kdgroup = role
            self.assertEqual(client.get(path).json()["total"], 0)
            self.assertEqual(client.get(path + "/1").status_code, 404)
            self.assertEqual(client.patch(path + "/1", json=block).status_code, 403)

        self.user.kdgroup = "adminpol"
        self.assertEqual(client.get(base + "/").json()["total"], 0)
        self.assertEqual(client.get(base + "/1").status_code, 404)
        self.assertEqual(client.get(path + "?is_local=true").json()["total"], 0)
        self.assertEqual(client.get(path + "?is_mutasi_keluar=true").status_code, 422)
        result = client.get(path + "?stblokir=0").json()
        self.assertEqual([row["idwp"] for row in result["data"]], [1])
        self.assertEqual(client.get(path + "/1").status_code, 200)
        self.assertEqual(client.patch(path + "/1", json=block).json()["groupblokir"], "POL")
        self.assertEqual(client.get(path + "?stblokir=1&groupblokir=POL").json()["total"], 1)
        self.assertEqual(client.patch(path + "/2", json={"tglblokir": None}).status_code, 403)
        self.assertEqual(client.patch(path + "/1", json={"tglblokir": None}).status_code, 200)
        self.assertEqual(client.patch(base + "/hapus/1").status_code, 403)
        self.user.idkabkota = None
        self.assertEqual(client.get(path).status_code, 403)
        self.assertEqual(client.get(path + "/1").status_code, 404)
        self.assertEqual(client.patch(path + "/1", json=block).status_code, 403)
        self.assertEqual(self.db.query(MasterHistory).count(), 2)

    def test_vehicle_block_owner_and_delete(self):
        client = self.detail_client()
        self.vehicle(1)
        self.db.commit()
        path = "/api/v1/masterwp/blokir/1"
        today = date.today().isoformat()
        for bad in ({"tglblokir": today, "keteblokir": "-"}, {"tglblokir": None, "keteblokir": "x"},
                    {"tglblokir": today, "groupblokir": "POL"}):
            self.assertEqual(client.patch(path, json=bad).status_code, 422)
        response = client.patch(path, json={"tglblokir": today, "keteblokir": "Pemeriksaan"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["groupblokir"], "UPT")
        self.assertEqual(client.patch(path, json={"tglblokir": today, "keteblokir": "Revisi"}).status_code, 200)
        self.user.kdgroup = "polisi"
        self.assertEqual(client.patch(path, json={"tglblokir": None}).status_code, 403)
        self.user.kdgroup = "penagihan"
        self.assertEqual(client.patch(path, json={"tglblokir": None}).status_code, 200)
        remove = "/api/v1/masterwp/hapus/1"
        self.assertEqual(client.patch(remove).status_code, 403)
        self.user.kdgroup = "adminpol"
        self.user.idkabkota = 4
        self.assertEqual(client.patch(remove).status_code, 403)
        self.user.idkabkota = 3
        self.assertEqual(client.patch(remove).status_code, 200)
        self.assertEqual(client.patch(remove).status_code, 409)
        rows = self.db.query(MasterHistory).order_by(MasterHistory.idhistory).all()
        self.assertEqual([(h.kdhist, h.userupdhist) for h in rows], [("bk1", "test"), ("bk2", "test"), ("del", "test")])
        self.assertEqual((rows[1].keteblokir, rows[1].groupblokir), ("Revisi", "UPT"))
        self.assertIsNone(rows[-1].tglhapus)
        self.assertEqual(self.db.get(MasterWp, 1).status, "0")

    def test_vehicle_action_history_failure_rolls_back(self):
        client = self.detail_client()
        self.vehicle(1)
        self.db.commit()
        self.user.kdgroup = "adminpol"
        with patch.object(MasterWpRepositoryImpl, "_snapshot", side_effect=IntegrityError("fail", {}, Exception())):
            for action, body in (("blokir", {"tglblokir": date.today().isoformat(), "keteblokir": "Test"}), ("hapus", {})):
                with self.assertRaises(IntegrityError):
                    client.patch(f"/api/v1/masterwp/{action}/1", json=body)
                row = self.db.get(MasterWp, 1)
                self.assertIsNone(row.tglhapus)
                self.assertIsNone(row.tglblokir)
        self.assertEqual(self.db.query(MasterHistory).count(), 0)

    def test_master_protected_fields_and_compatibility_route(self):
        client = self.detail_client()
        self.vehicle(1)
        self.db.commit()
        for field, value in (("tglhapus", date.today().isoformat()), ("groupblokir", "UPT"),
                             ("objekbadanno", "DG1A"), ("validinbypol", "fake"), ("status", "0")):
            response = client.patch("/api/v1/masterwp/1", json={field: value})
            self.assertEqual(response.status_code, 403, response.text)
        self.user.idkabkota = 5
        self.assertEqual(client.put("/api/v1/masterwp/mutasi/1", json={"alamat": "Other"}).status_code, 403)
        self.assertIsNone(self.db.get(MasterWp, 1).alamat)

    def test_stnk_pairs_and_dates(self):
        client = self.detail_client()
        self.user.kdgroup = "polisi"
        self.vehicle(1)
        self.db.commit()
        path = "/api/v1/masterwp/pengesahan/1"
        fields = {f"{key}{i}": None for key in ("nosah", "tglsah") for i in range(1, 5)}
        fields["nosah1"] = "0123456789"
        self.assertEqual(client.patch(path, json=fields).status_code, 422)
        fields["tglsah1"] = date.today().isoformat()
        self.assertEqual(client.patch(path, json=fields).status_code, 200)
        self.assertEqual(client.patch(path, json=fields).status_code, 409)
        registration = dict(daftarstnk="A", nostnkb="123", nobpkb="456", tglstnk="2025-01-01",
                            sdstnk="2024-01-01", tglcetakstnk=date.today().isoformat())
        path = "/api/v1/masterwp/stnk/1"
        self.assertEqual(client.patch(path, json=registration).status_code, 422)
        registration["sdstnk"] = "2030-01-01"
        self.assertEqual(client.patch(path, json=registration).status_code, 200)
        self.assertEqual(self.db.get(MasterWp, 1).nostnkb, "123")
        self.assertEqual(self.db.query(MasterHistory).one().kdhist, "prt")

    def registration_data(self):
        self.police_destination()
        self.db.commit()
        return dict(objekbadanno="DG123AB", kdplat="01", namabadan="Pemilik", alamat="Alamat",
                    idkabkokta=4, idkecamatan=40, idkelurahan=400, idjnsd=1, jnskendid="D01",
                    idmerk=1, tipe="A", norangka="FRAME", nomesin="ENGINE", warna="Biru",
                    kendke=1, tahunbuat=2020, kdmilik="1", kdguna="1", nobpkb="BPKB", nostnkb="STNK",
                    tglstnk=date(2025, 1, 1), sdstnk=date(2030, 1, 1), nikpemilik="1234567890123456")

    def test_migration_requires_complete_vehicle_and_authoritative_actor(self):
        client = self.detail_client()
        self.user.kdgroup = "polisi"
        self.user.idkabkota = 4
        body = self.registration_data() | dict(insidentil="0", nopollama="B99AB", created_by="wrong")
        body = api.MasterWpCreate(**body).model_dump(mode="json", exclude_unset=True)
        path = "/api/v1/masterwp/migrasi"
        for invalid in ({"namabadan": "-"}, {"nikpemilik": None}, {"idkelurahan": 401}, {"tglstnk": None}):
            self.assertEqual(client.post(path, json=body | invalid).status_code, 422)
        self.assertEqual(client.post(path, json=body | {"validoutbyupt": "fake"}).status_code, 403)
        with patch.object(MasterWpRepositoryImpl, "_get_wpdata_revenue_ids", return_value=[1, 2]):
            result = client.post(path, json=body)
            self.assertEqual(result.status_code, 200, result.text)
            self.assertEqual(result.json()["created_by"], "test")
            self.assertEqual(client.post(path, json=body).status_code, 409)
        self.assertEqual(self.db.query(MasterHistory).one().kdhist, "ms2")

    def test_manual_plate_scope_frame_and_snapshots(self):
        from app.usecases.perubahan_nopol import change_plate
        self.vehicle(1, idkabkokta=4, objekbadanno="DG99AB", norangka="FRAME")
        data = self.registration_data() | dict(nopollama="DG99AB", validinbypol="fake")
        user = SimpleNamespace(userid="officer", kdgroup="polisi", idkabkota=3)
        with self.assertRaises(api.AccessDeniedError):
            change_plate(self.db, 1, data, None, user, allow_manual=True)
        user.idkabkota = 4
        with self.assertRaises(HTTPException):
            change_plate(self.db, 1, data | {"norangka": "OTHER"}, None, user, allow_manual=True)
        result = change_plate(self.db, 1, data, None, user, allow_manual=True)
        self.assertIsNone(result.validinbypol)
        self.assertEqual(self.db.get(MasterWp, 1).status, "0")
        self.assertEqual({h.kdhist for h in self.db.query(MasterHistory)}, {"pn1", "pn2"})
        before = self.db.query(MasterHistory).filter_by(kdhist="pn1").one()
        self.assertIsNone(before.keteblokir)
        self.assertNotEqual(before.status, "0")

    def test_incoming_other_province_history(self):
        client = self.detail_client()
        self.user.kdgroup = "polisi"
        self.user.idkabkota = 4
        body = self.registration_data() | dict(insidentil="0", nopollama="b 99 ab", tglvalidpolin=date.today())
        with patch.object(api.APPUSER_SESSIONS, "get_userid", return_value=self.user.userid), \
             patch.object(api.AppUserUseCase, "get_by_id", return_value=self.user), \
             patch.object(api.MasterUptUseCase, "get_by_id", return_value=SimpleNamespace(idkabkota=4)), \
             patch.object(MasterWpRepositoryImpl, "_get_wpdata_revenue_ids", return_value=[1, 2]):
            result = client.post("/api/v1/masterwp/mutasi", headers={"Authorization": "Bearer test"},
                                 json=api.MasterWpCreate(**body).model_dump(mode="json", exclude_unset=True))
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(self.db.query(MasterHistory).one().kdhist, "ms2")

    def test_registration_history(self):
        self.assertEqual(api.registration_history("DG123AB", None), "new")
        self.assertEqual(api.registration_history("DG123AB", "b 12 ab"), "ms2")
        self.assertIsNone(api.registration_history("DG123AB", "dg 12 z"))

    def prepare_changes(self):
        client = self.detail_client()
        self.vehicle(1)
        for model in (MasterFlow, JnsHist):
            model.__table__.create(self.db.get_bind())
        flows = {"41": "jb", "42": "hw", "51": "ub", "52": "gm"}
        for flow, prefix in flows.items():
            self.db.add(MasterFlow(kdflow=flow, nmflow=prefix, atbkend="Y"))
            for suffix in ("1", "2"):
                self.db.add(JnsHist(kdflow=flow, kdhist=prefix + suffix, nmhist=prefix))
        self.db.commit()
        return client, flows

    def test_perubahan_pairs(self):
        client, flows = self.prepare_changes()
        path = "/api/v1/masterwp/1"
        options = client.get("/api/v1/masterwp/perubahan").json()
        self.assertEqual([row["kdflow"] for row in options], list(flows))
        self.assertEqual(client.patch(path, json={"perubahan": "31"}).status_code, 422)
        result = client.patch(path, json={"alamat": "Lama"})
        self.assertEqual(result.status_code, 200, result.text)
        self.assertEqual(self.db.query(MasterHistory).count(), 0)
        old = "Lama"
        for flow, prefix in flows.items():
            result = client.patch(path, json={"perubahan": flow, "alamat": prefix, "updated_by": "fake"})
            self.assertEqual(result.status_code, 200, result.text)
            rows = self.db.query(MasterHistory).filter(MasterHistory.kdhist.like(prefix + "%")).order_by(MasterHistory.idhistory)
            self.assertEqual([(r.kdhist, r.alamat, r.userupdhist) for r in rows],
                             [(prefix + "1", old, "test"), (prefix + "2", prefix, "test")])
            old = prefix

    def test_perubahan_rollback(self):
        client, _ = self.prepare_changes()
        original = MasterWpRepositoryImpl._snapshot

        def fail_after(repo, wp, code, actor):
            if code == "jb2":
                raise IntegrityError("fail", {}, Exception())
            original(repo, wp, code, actor)

        with patch.object(MasterWpRepositoryImpl, "_snapshot", fail_after), self.assertRaises(IntegrityError):
            client.patch("/api/v1/masterwp/1", json={"alamat": "Baru", "perubahan": "41"})
        self.assertIsNone(self.db.get(MasterWp, 1).alamat)
        self.assertEqual(self.db.query(MasterHistory).count(), 0)
