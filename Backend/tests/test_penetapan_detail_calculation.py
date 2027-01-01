from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from sqlalchemy import Integer, MetaData, create_engine, select
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import (
    AppUser, TransDataKohir, TransStsHistory,
    MasterFlow,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterKecamatan,
    MasterKelurahan,
    MasterUpt,
    MasterWp,
    MasterWpData,
    TransHistPendataan,
    TransHistPendataanDet,
    TransPendataan,
    TransPendataanDet,
    TransPenetapan,
)
from app.infrastructure.repositories.pendataan_repository_impl import PendataanRepositoryImpl
from app.infrastructure.repositories.penetapan_repository_impl import PenetapanRepositoryImpl
from app.usecases.penetapan_usecase import PenetapanUsecase


def test_pending_penetapan_matches_legacy_accounts_and_grouped_details():
    engine = create_engine("sqlite://")
    for model in (
        MasterFlow, MasterJnsPendapatan, MasterKabKota, MasterKecamatan, MasterKelurahan,
        MasterUpt, MasterWp, MasterWpData, TransPendataan, TransPendataanDet, TransPenetapan,
    ):
        model.__table__.create(engine)

    start, end = date(2025, 1, 1), date(2026, 1, 1)
    with Session(engine) as db:
        db.add_all([
            MasterWp(idwp=1, objekbadanno="DB1234AB", namabadan="Pemilik", insidentil="0", nopollama="", kdplat="H"),
            MasterWp(idwp=2, objekbadanno="DB9999AB", namabadan="Pemilik", insidentil="0", nopollama="", kdplat="H", tglhapus=end),
            MasterFlow(kdflow="01", nmflow="Daftar ulang", pkb="41", bbn1="42", swd="31", tnkb="16"),
            *[
                MasterJnsPendapatan(idjnsd=idjnsd, nmjnspendapatan=code, kdrek=code)
                for idjnsd, code in enumerate(("4.1.1.01.01", "4.1.1.03", "4.9.9.02.01", "4.9.9.01.01"), 1)
            ],
            *[
                MasterWpData(idwpdata=idwpdata, idwp=idwp, idjnsd=idjnsd)
                for idwpdata, idwp, idjnsd in [(11, 1, 1), (12, 1, 2), (13, 1, 3), (14, 1, 4), (21, 2, 1)]
            ],
            *[
                TransPendataan(
                    idpendataan=record_id, idwpdata=idwpdata, spt=spt, masaawal=start,
                    masaakhir=end, uruttgl=sequence, idupt=idupt, tarifpjk=100,
                    status="1", kdflow="01",
                )
                for record_id, idwpdata, spt, sequence, idupt in [
                    (1, 11, "300", 1, 1), (2, 12, "301", 1, 1), (3, 13, "302", 1, 1),
                    (4, 14, "303", 1, 1), (5, 11, "100", 2, 1), (6, 11, "101", 2, 1),
                    (7, 11, "102", 2, 1), (8, 11, "200", 3, 1), (9, 21, "050", 1, 1),
                    (10, 11, "400", 4, 2), (11, 12, "299", 5, 1), (12, 12, "298", 1, 2),
                ]
            ],
            *[
                TransPendataanDet(
                    idpendataandet=detail_id, idpendataan=record_id, transid=transid,
                    nourut=1, ket1="", usahaid=1, tarifpajak=10, status="1",
                )
                for detail_id, record_id, transid in [(1, 5, "41"), (2, 5, "42"), (3, 6, "31"), (4, 7, "16")]
            ],
            *[
                TransPenetapan(
                    idpenetapan=assessment_id, idkohir=assessment_id, idwpdata=11,
                    masaawal=start, masaakhir=end, uruttgl=sequence, tglpenetapan=assessment_date,
                    tarifpajak=100, statbayar="0", status="1",
                )
                for assessment_id, sequence, assessment_date in [(1, 3, end), (2, 3, None), (3, 1, None)]
            ],
        ])
        db.flush()

        usecase = PenetapanUsecase(PenetapanRepositoryImpl(db))
        grouped_page = usecase.get_pending_list(nopol="1234", idupt=1, limit=1)
        legacy_page = usecase.get_pending_list(nopol="DB1234AB", is_match=True, idupt=1, page=2, limit=1)
        empty_page = usecase.get_pending_list(idupt=1, page=3, limit=1)
        other_upt = usecase.get_pending_list(idupt=2)

    assert grouped_page.total == legacy_page.total == 2
    assert empty_page.total == 2
    assert empty_page.data == []
    grouped, legacy = grouped_page.data[0], legacy_page.data[0]
    assert (grouped.spt, grouped.swd, grouped.bbn, grouped.pnb) == ("100", "101", "100", "102")
    assert (legacy.spt, legacy.swd, legacy.bbn, legacy.pnb) == ("300", "302", "301", "303")
    assert legacy.obn == legacy.nopol == "DB1234AB"
    assert legacy.pajak == Decimal("100")
    assert "idprosespendataan" not in legacy.model_dump()
    assert [(row.spt, row.swd, row.bbn, row.pnb) for row in other_upt.data] == [("400", "-", "-", "-")]


def test_penetapan_detail_uses_the_same_plate_rates_as_pendataan_save():
    db = MagicMock()
    query = MagicMock()
    for method_name in ("join", "outerjoin", "filter"):
        getattr(query, method_name).return_value = query

    pendataan = SimpleNamespace(
        idpendataan=10,
        idwpdata=20,
        tarifpjk=None,
        spt="SPT-2026",
        kdflow="01",
        tglpendataan=date(2026, 9, 29),
        masaawal=date(2025, 4, 26),
        masaakhir=date(2026, 4, 26),
        idupt=1,
        uruttgl=1,
    )
    wp = SimpleNamespace(
        idwp=1,
        idmerk=1,
        tipe="MODEL-X",
        tahunbuat=2020,
        kdplat="H",
        kendke=1,
        sdstnk=date(2025, 4, 26),
        akhirskp=date(2025, 4, 26),
        jnskendid="C01",
        cylinder=1500,
        bbm="Bensin",
        warna="Hitam",
        merk="Contoso",
        objekbadanno="B1234CD",
        namabadan="Pemilik",
        namapemilik=None,
        alamat="Alamat",
        nobpkb="BPKB-1",
        nostnkb="STNK-1",
        norangka="RANGKA-1",
        nomesin="MESIN-1",
        tglstnk=date(2024, 4, 26),
    )
    upt = SimpleNamespace(nmupt="UPTD")
    flow = SimpleNamespace(
        nmflow="Daftar Ulang",
        pkb="1",
        bbn1="42",
        bbn2="0",
        swd="1",
        stnkbaru="1",
        perpanjangstnk="0",
        tnkb="0",
    )
    jns_pendapatan = SimpleNamespace(kdrek="4.1.1", nmjnspendapatan="PKB")
    query.first.return_value = (pendataan, wp, upt, flow, jns_pendapatan)
    db.query.return_value = query
    db.execute.return_value.all.return_value = [
        (SimpleNamespace(idpendataan=index), account)
        for index, account in enumerate(("4.1.1.01", "4.1.1.03", "4.9.9.02", "4.9.9.01"), 10)
    ]

    repository = PenetapanRepositoryImpl(db)
    repository.tax_tariff_queries.get_vehicle_tariff = MagicMock(
        return_value=SimpleNamespace(
            nilaijual=Decimal("11900000"),
            bobot=Decimal("1"),
        )
    )
    repository.tax_tariff_queries.get_plate_tax_rates = MagicMock(
        return_value=SimpleNamespace(
            kdplat="H", numpkb=Decimal("1.5"), opsnumpkb=Decimal("1.2"), minnumpkb=Decimal("24.7"),
            opspkb=Decimal("66"), opsnumbbn1=Decimal("12"), minnumbbn1=Decimal("37"), opsbbn=Decimal("66"),
        )
    )
    repository._get_swdkllj_tariffs = MagicMock(
        return_value={"12": Decimal("35000")}
    )
    repository._get_pnbp_tariffs = MagicMock(
        return_value={"Penerbitan STNK": Decimal("160000")}
    )

    result = repository.get_penetapan_detail(10)

    repository.tax_tariff_queries.get_vehicle_tariff.assert_called_once_with(1, "MODEL-X", 2020, "C01")
    repository.tax_tariff_queries.get_plate_tax_rates.assert_called_once_with("H")
    assert result.pajakprovinsi.pkb == Decimal("107528")
    assert result.pajakprovinsi.bbnkb == Decimal("899640")
    assert result.pajakprovinsi.opsenpkb == Decimal("70968")
    assert result.pajakprovinsi.opsenbbnkb == Decimal("593762")
    assert result.pajakprovinsi.totalopsen == Decimal("664730")
    assert result.pajakprovinsi.totalprovinsi == Decimal("1007168")
    assert result.pajakprovinsi.grandtotal == Decimal("1671898")
    assert result.pajakpokok.pokokpkb == Decimal("178496")
    assert result.pajakpokok.pokokbbnkb == Decimal("1493402")
    assert result.pajakpokok.pokokswdkljj == Decimal("35000")
    assert result.pajakpokok.pokokpnbp == Decimal("160000")
    assert result.pajakpokok.total == Decimal("1866898")


def test_delete_pendataan_by_nopol_archives_the_selected_transaction():
    engine = create_engine("sqlite://")
    for model in (MasterWp, MasterWpData, MasterFlow, MasterJnsPendapatan, TransPendataan, TransPendataanDet, TransPenetapan):
        model.__table__.create(engine)
    # SQLite generates row IDs only for INTEGER primary keys.
    metadata = MetaData()
    for model in (TransHistPendataan, TransHistPendataanDet):
        table = model.__table__.to_metadata(metadata)
        next(iter(table.primary_key.columns)).type = Integer()
    metadata.create_all(engine)

    older_start, older_end, recorded_on = date(2024, 1, 1), date(2025, 1, 1), date(2026, 1, 1)
    with Session(engine) as db:
        db.add(MasterWp(
            idwp=1, objekbadanno="DB1234AB", namabadan="Pemilik",
            insidentil="0", nopollama="", kdplat="H",
        ))
        db.add_all([
            MasterWpData(idwpdata=idwpdata, idwp=1, idjnsd=idwpdata, tglpendataan=recorded_on)
            for idwpdata in (11, 12, 13, 14)
        ])
        db.add_all([
            TransPendataan(
                idpendataan=record_id, idwpdata=idwpdata, spt=f"{record_id:08}", idupt=idupt,
                status=status, uruttgl=sequence, tarifpjk=100, tglpendataan=recorded_on,
                masaawal=masaawal, masaakhir=masaakhir, updated_by="original-editor",
            )
            for record_id, idwpdata, idupt, status, sequence, masaawal, masaakhir in [
                (1, 11, 1, "1", 1, older_start, older_end),
                (2, 12, 1, "1", 2, older_end, recorded_on),
                (3, 12, 2, "1", 1, older_start, older_end),
                (4, 12, 1, "2", 4, older_end, recorded_on),
                (5, 12, 1, "1", 5, older_end, recorded_on),
                (6, 12, 1, "1", 6, older_end, recorded_on),
                (8, 11, 1, "1", 1, older_end, recorded_on),
                (9, 12, 1, "1", 1, older_start, older_end),
                (10, 13, 1, "1", 1, older_start, older_end),
                (11, 14, 1, "1", 1, older_start, older_end),
                (12, 12, 1, "1", 2, older_start, older_end),
            ]
        ])
        db.add_all([
            TransPendataanDet(
                idpendataandet=1, idpendataan=1, nourut=1, nokohir="REF-01", transid="41",
                ket1="", usahaid=1, tarifpajak=100, status="1", updated_by="detail-editor",
            ),
            TransPendataanDet(
                idpendataandet=5, idpendataan=5, idpenetapan=100, nourut=1, transid="41",
                ket1="", usahaid=1, tarifpajak=100, status="1",
            ),
            TransPendataanDet(
                idpendataandet=8, idpendataan=8, nourut=1, transid="41",
                ket1="", usahaid=1, tarifpajak=100, status="1",
            ),
            *[
                TransPendataanDet(
                    idpendataandet=record_id, idpendataan=record_id, nourut=1, transid=transid,
                    ket1="", usahaid=1, tarifpajak=100, status="1",
                )
                for record_id, transid in [(9, "31"), (10, "42"), (11, "16")]
            ],
            TransPenetapan(
                idpenetapan=100, idkohir=100, idwpdata=12, masaawal=date(2025, 1, 1),
                masaakhir=recorded_on, uruttgl=6, tglpenetapan=recorded_on,
                tarifpajak=100, statbayar="0", status="1",
            ),
        ])
        db.commit()

        repository = PenetapanRepositoryImpl(db)
        found = repository.get_pending_spt_by_nopol(" db 1234 ab ", idupt=1)
        assert [(item.idpendataan, item.spt, item.obyekbadanid) for item in found] == [
            (1, "00000001", 11), (2, "00000002", 12), (8, "00000008", 11),
            (9, "00000009", 12), (10, "00000010", 13), (11, "00000011", 14), (12, "00000012", 12),
        ]
        assert (found[0].masaawal, found[0].masaakhir) == (older_start, older_end)
        assert (found[2].masaawal, found[2].masaakhir) == (older_end, recorded_on)
        assert repository.get_pending_spt_by_nopol("DB1234", idupt=1) == []

        db.add_all([
            MasterWp(idwp=2, objekbadanno="DB 1234 AB", namabadan="Other owner", insidentil="0", nopollama="", kdplat="H"),
            MasterWpData(idwpdata=21, idwp=2, idjnsd=11),
            TransPendataan(
                idpendataan=7, idwpdata=21, spt="00000007", idupt=1, status="1", uruttgl=1, tarifpjk=100,
                masaawal=older_start, masaakhir=older_end,
            ),
        ])
        db.commit()
        for ineligible_id in (3, 4, 5, 6):
            assert repository.delete_pendataan_by_nopol(
                "DB1234AB", idpendataan=ineligible_id, idupt=1, current_user="operator",
            ) == "not_found"
        assert repository.delete_pendataan_by_nopol(
            "DB9999ZZ", idpendataan=1, idupt=1, current_user="operator",
        ) == "not_found"

        db.get(TransPendataanDet, 9).idpenetapan = 100
        db.commit()
        assert repository.delete_pendataan_by_nopol(
            "DB1234AB", idpendataan=1, idupt=1, current_user="operator",
        ) == "conflict"
        assert db.get(TransPendataan, 1) is not None
        assert db.scalars(select(TransHistPendataan)).all() == []
        db.get(TransPendataanDet, 9).idpenetapan = None
        db.commit()

        # An error after the archive begins must leave both live and history tables intact.
        db.connection().exec_driver_sql(
            "CREATE TEMP TRIGGER reject_delete BEFORE DELETE ON transpendataan WHEN OLD.idpendataan = 9 "
            "BEGIN SELECT RAISE(ABORT, 'delete failed'); END"
        )
        try:
            repository.delete_pendataan_by_nopol("DB1234AB", idpendataan=1, idupt=1, current_user="operator")
        except Exception as error:
            assert "delete failed" in str(error)
        else:
            raise AssertionError("Expected the test trigger to abort deletion")
        assert db.get(TransPendataan, 1) is not None
        assert db.get(TransPendataanDet, 1) is not None
        assert db.get(MasterWpData, 11).tglpendataan == recorded_on
        assert db.scalars(select(TransHistPendataan)).all() == []
        assert db.scalars(select(TransHistPendataanDet)).all() == []
        db.connection().exec_driver_sql("DROP TRIGGER reject_delete")

        deleted = PenetapanUsecase(repository).delete_pendataan_by_nopol(
            "DB1234AB", idpendataan=10, idupt=1, current_user="operator",
        )
        deleted_ids = (1, 9, 10, 11)
        assert deleted == [item for item in found if item.idpendataan in deleted_ids]
        assert db.scalars(select(TransPendataan.idpendataan).order_by(TransPendataan.idpendataan)).all() == [
            2, 3, 4, 5, 6, 7, 8, 12,
        ]
        assert db.scalars(select(TransPendataanDet.idpendataandet).order_by(TransPendataanDet.idpendataandet)).all() == [5, 8]
        assert db.get(MasterWpData, 11).tglpendataan == recorded_on
        assert db.get(MasterWpData, 12).tglpendataan == recorded_on
        assert db.get(MasterWpData, 13).tglpendataan is None
        assert db.get(MasterWpData, 14).tglpendataan is None

        headers = db.scalars(select(TransHistPendataan).order_by(TransHistPendataan.spt)).all()
        details = {detail.idhistpendataan: detail for detail in db.scalars(select(TransHistPendataanDet))}
        assert [header.idpendataan for header in headers] == list(deleted_ids)
        assert set(details) == {header.idhistpendataan for header in headers}
        detail = details[headers[0].idhistpendataan]
        assert headers[0].histid == detail.histid == "spt"
        assert headers[0].archived_by == detail.archived_by == "operator"
        assert headers[0].archived_at == detail.archived_at
        assert headers[0].updated_by == "original-editor"
        assert detail.updated_by == "detail-editor"
        assert detail.idhistpendataan == headers[0].idhistpendataan
        assert detail.idpenetapan is None
        assert detail.nokohir == "REF-01"
        assert repository.delete_pendataan_by_nopol(
            "DB1234AB", idpendataan=10, idupt=1, current_user="operator",
        ) == "not_found"
        assert db.get(TransPendataan, 8) is not None

        assert repository.delete_pendataan_by_nopol(
            "DB1234AB", idpendataan=8, idupt=1, current_user="operator",
        ) == [found[2]]
        assert db.get(MasterWpData, 11).tglpendataan is None


def test_grouped_pendataan_updates_the_dates_of_saved_tax_components():
    engine = create_engine("sqlite://")
    for model in (AppUser, MasterWp, MasterWpData, MasterFlow, MasterJnsPendapatan, TransPenetapan, TransDataKohir, TransStsHistory):
        model.__table__.create(engine)
    metadata = MetaData()
    for model in (TransPendataan, TransPendataanDet, TransHistPendataan, TransHistPendataanDet):
        table = model.__table__.to_metadata(metadata)
        next(iter(table.primary_key.columns)).type = Integer()
    metadata.create_all(engine)

    with Session(engine) as db:
        db.add_all([
            AppUser(userid="operator", idupt=1, kdtahap="1", kdgroup="test"),
            MasterWp(idwp=1, objekbadanno="DB1234AB", namabadan="Pemilik", insidentil="0", nopollama="", kdplat="H",
                     nobpkb="1234567", tglstnk=date(2024, 1, 1), sdstnk=date(2029, 1, 1)),
            MasterFlow(kdflow="01", nmflow="PKB dan SWD", pkb="41", swd="31"),
            MasterFlow(kdflow="02", nmflow="Seluruh komponen", pkb="41", bbn1="42", swd="31", stnkbaru="15", tnkb="16"),
            *[
                MasterJnsPendapatan(idjnsd=idjnsd, nmjnspendapatan=code, kdrek=code)
                for idjnsd, code in enumerate(("4.1.1.01.01", "4.1.1.03.01", "4.9.9.02.01", "4.9.9.01.01", "4.1.1.09"), 1)
            ],
            *[MasterWpData(idwpdata=10 + idjnsd, idwp=1, idjnsd=idjnsd) for idjnsd in range(1, 6)],
            MasterWpData(idwpdata=21, idwp=2, idjnsd=3),
        ])
        original_date = date(2024, 1, 1)
        db.flush()
        db.get(MasterWpData, 11).tglpendataan = original_date
        db.commit()

        def component_group(*transids):
            amount = Decimal("100")
            return {
                "tarifpjk": amount,
                "jmlomzetawal": amount,
                "components": [
                    {"transid": transid, "nourut": 1, "usahaid": 1, "detail_amount": amount,
                     "tarifpjk": amount, "jmlomzetawal": amount}
                    for transid in transids
                ],
            }

        repository = PendataanRepositoryImpl(db)
        older_period = [SimpleNamespace(awal=original_date, akhir=date(2025, 1, 1))]
        later_period = [SimpleNamespace(awal=date(2025, 1, 1), akhir=date(2026, 1, 1))]
        with patch.object(repository, "_allocate_spt_batch", return_value=["00000001", "00000002"]):
            first_save = repository.save_pendataan(
                11, "01", older_period, [component_group("41"), component_group("31")], "1", "operator",
            )
        assert [db.get(TransPendataan, record_id).idwpdata for record_id, _ in first_save] == [11, 13]
        assert db.get(MasterWpData, 11).tglpendataan == original_date
        swd_recorded_on = db.get(MasterWpData, 13).tglpendataan
        assert swd_recorded_on is not None
        assert db.get(MasterWpData, 12).tglpendataan is None
        assert db.get(MasterWpData, 14).tglpendataan is None

        with patch.object(repository, "_allocate_spt_batch", return_value=["00000003", "00000004", "00000005", "00000006"]):
            saved = repository.save_pendataan(
                11, "02", later_period,
                [component_group("41"), component_group("42"), component_group("31"), component_group("15", "16")],
                "1", "operator",
            )
        assert [db.get(TransPendataan, record_id).idwpdata for record_id, _ in saved] == [11, 12, 13, 14]
        selected_id = saved[0][0]
        recorded_on = db.get(TransPendataan, selected_id).tglpendataan
        for idwpdata in (12, 14):
            assert db.get(MasterWpData, idwpdata).tglpendataan == recorded_on
            assert db.get(MasterWpData, idwpdata).updated_by == "operator"
        assert db.get(MasterWpData, 13).tglpendataan == swd_recorded_on
        assert db.get(MasterWpData, 13).updated_by == "operator"
        assert db.get(MasterWpData, 15).tglpendataan is None
        assert db.get(MasterWpData, 21).tglpendataan is None

        deleted = PenetapanRepositoryImpl(db).delete_pendataan_by_nopol(
            "DB1234AB", idpendataan=selected_id, idupt=1, current_user="operator",
        )
        assert [row.idpendataan for row in deleted] == [record_id for record_id, _ in saved]
        assert db.get(MasterWpData, 11).tglpendataan == original_date
        assert db.get(MasterWpData, 12).tglpendataan is None
        assert db.get(MasterWpData, 13).tglpendataan == swd_recorded_on
        assert db.get(MasterWpData, 14).tglpendataan is None
