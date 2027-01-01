import os
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from decimal import Decimal
from threading import Barrier
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import Integer, MetaData, Numeric, column, create_engine, event, select, table
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateSchema, DropSchema

from app.core.exceptions import AccessDeniedError
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.orm.models import (
    AppUser, JnsGuna, JnsJr, JnsKendaraan, JnsModel, JnsPlat, JnsProgresif, JnsTarif, JnsUmum, MasterKabKota, MasterKabKotaAll,
    MasterBendahara, MasterFlow, MasterHistory, MasterJnsPendapatan, MasterKecamatan,
    MasterPegawai, MasterTarif, MasterUpt, MasterWp, MasterWpData,
    TransactionControl, TransDataKohir, TransPembayaran, TransPendataan, TransPendataanDet, TransPenetapan,
    TransPengajuan, TransStsHistory, TransPenagihan, JnsStatPenagihan,
    TransHistPendataan, TransHistPendataanDet, TransHistPenetapan,
)
from app.infrastructure.repositories.ketetapan_repository_impl import KetetapanRepositoryImpl
from app.infrastructure.repositories.pembayaran_repository_impl import PembayaranRepositoryImpl
from app.infrastructure.repositories.penetapan_omzet_view import PENETAPAN_OMZET
from app.infrastructure.repositories.penetapan_repository_impl import PenetapanRepositoryImpl
from app.interfaces.api.ketetapan import _get_list_kdgroup, get_ketetapan_detail, hitung_denda
from app.interfaces.api.pembayaran import calculate_pembayaran, router as pembayaran_router, validasi_jr
from app.schemas.pendataan_schema import RecordStatus
from app.schemas.ketetapan_schema import CalculateDendaRequest, UpdateDendaRequest
from app.schemas.pembayaran_schema import (
    CetakPembayaranRequest, ProcessPembayaranRequest, SynchronizePembayaranRequest, UpdateNoseriRequest,
)
from app.schemas.penetapan_schema import ProcessPenetapanRequest
from app.usecases.ketetapan_usecase import KetetapanUsecase
from app.usecases.pembayaran_usecase import PembayaranUsecase
from app.usecases.penetapan_usecase import PenetapanUsecase


@pytest.fixture
def legacy_assessment(monkeypatch):
    monkeypatch.setenv("PENDATAAN_SPT_DATABASE_YEAR", "2026")
    engine = create_engine(os.getenv("PENETAPAN_TEST_DATABASE_URL", "sqlite://"))
    schema = None
    if engine.dialect.name == "postgresql":
        schema = f"penetapan_test_{uuid4().hex}"
        with engine.begin() as connection:
            connection.execute(CreateSchema(schema))
    engine = engine.execution_options(schema_translate_map={"public": schema, None: schema})
    metadata = MetaData()
    for model in (
        MasterFlow, MasterHistory, MasterJnsPendapatan, MasterUpt, MasterWp, MasterWpData,
        TransactionControl, TransDataKohir, TransPembayaran, TransPendataan, TransPendataanDet, TransPenetapan,
        TransHistPendataan, TransHistPendataanDet, TransHistPenetapan,
        TransPenagihan, JnsStatPenagihan, AppUser, JnsGuna, JnsJr, JnsKendaraan, JnsModel, JnsPlat, JnsProgresif, JnsTarif, JnsUmum,
        MasterBendahara, MasterKabKota, MasterKabKotaAll, MasterKecamatan, MasterPegawai, MasterTarif, TransPengajuan, TransStsHistory,
    ):
        table = model.__table__.to_metadata(metadata)
        if not schema and model in (
            MasterHistory, TransPenetapan, TransHistPendataan, TransHistPendataanDet, TransHistPenetapan,
        ):
            next(iter(table.primary_key.columns)).type = Integer()
    metadata.create_all(engine)

    set_date = date(2026, 9, 4)
    end_date = date(2027, 9, 4)
    with Session(engine, autoflush=False) as db:
        db.add_all([
            MasterWp(idwp=1, objekbadanno="DB1234AB", namabadan="Pemilik", idkabkokta=3,
                     insidentil="0", nopollama="", kdplat="H", lastskp="25080000", akhirskp=set_date),
            MasterUpt(idupt=626, kdupt="626", nmupt="Halmahera Utara", upt_type="UPT"),
            MasterFlow(kdflow="11", nmflow="Registrasi", pkb="11", bbn1="21", swd="31", stnkbaru="41", tnkb="42"),
            TransDataKohir(idkohir=26080744, idwp=1, idupt=626, skrupt="00160517", penagih=""),
            *[
                TransactionControl(
                    jenispendapatanid=code, namatransaksi=code, yeartransaksi="26", monthtransaksi="9",
                    lastnum=lastnum, lastdate=datetime(2026, 9, 4), resettype="Y",
                )
                for code, lastnum in (
                    ("KOHIRID", 80740), ("NOKOHIR", 209750), ("NOSSPD", 208998), ("KDBYR", 45403),
                )
            ],
        ])
        for index, (account, codes, tax_base) in enumerate([
            ("4.1.1.01", ("11",), 11900000), ("4.1.1.03", ("21",), 11900000),
            ("4.9.9.02", ("31",), 35000), ("4.9.9.01", ("41", "42"), 160000),
        ], 1):
            db.add_all([
                MasterJnsPendapatan(idjnsd=index, nmjnspendapatan=account, kdrek=account),
                MasterWpData(idwpdata=index, idwp=1, idjnsd=index),
                TransPendataan(
                    idpendataan=index, spt=str(26214855 + index), idwpdata=index, tglpendataan=set_date,
                    masaawal=set_date, masaakhir=end_date, uruttgl=1, jmlomzetawal=tax_base,
                    tarifpjk=tax_base, idupt=626, kdflow="11", status="1",
                ),
                *[
                    TransPendataanDet(
                        idpendataandet=index * 10 + seq, idpendataan=index, nourut=seq, transid=code,
                        ket1="", usahaid=index, tarifpajak=tax_base, status="1",
                    )
                    for seq, code in enumerate(codes, 1)
                ],
            ])
        db.commit()
        request = ProcessPenetapanRequest(
            idpendataan=1, idwpdata=1, tglpenetapan=set_date, tgljatuhtempo=set_date,
            pajakpokok=dict(
                pokokpkb=178496, pokokbbnkb=1493402, pokokswdkljj=35000, pokokpnbp=160000, total=1866898,
            ),
            pajakprovinsi=dict(
                pkb=107528, bbnkb=899640, opsenpkb=70968, opsenbbnkb=593762, totalprovinsi=1007168,
                totalopsen=664730, grandtotal=1671898,
            ),
        )
        yield db, PenetapanUsecase(PenetapanRepositoryImpl(db)), request
    if schema:
        with engine.begin() as connection:
            connection.execute(DropSchema(schema, cascade=True))
    engine.dispose()


def test_penetapan_preview_only_charges_components_in_selected_spt_group(legacy_assessment, monkeypatch):
    db, usecase, request = legacy_assessment
    wp = db.get(MasterWp, 1)
    wp.nobpkb = "BPKB"
    wp.norangka = "RANGKA"
    wp.nomesin = "MESIN"
    wp.tglstnk = wp.sdstnk = request.tglpenetapan

    # BBN and PNBP exist for the vehicle but belong to a different period or flow.
    db.get(TransPendataan, 2).masaakhir = date(2028, 9, 4)
    db.get(TransPendataan, 4).kdflow = "other"
    db.commit()

    repository = PenetapanRepositoryImpl(db)
    monkeypatch.setattr(repository.tax_tariff_queries, "get_vehicle_tariff", lambda *_: SimpleNamespace(
        nilaijual=Decimal("11900000"), bobot=Decimal("1"),
    ))
    monkeypatch.setattr(repository.tax_tariff_queries, "get_plate_tax_rates", lambda *_: SimpleNamespace(
        kdplat="H", numpkb=Decimal("1.5"), opsnumpkb=Decimal("1.2"), minnumpkb=Decimal("24.7"),
        opspkb=Decimal("66"), opsnumbbn1=Decimal("12"), minnumbbn1=Decimal("37"), opsbbn=Decimal("66"),
    ))
    monkeypatch.setattr(repository, "_get_swdkllj_tariffs", lambda _: {"12": Decimal("35000")})
    monkeypatch.setattr(repository, "_get_pnbp_tariffs", lambda _: {"Penerbitan STNK": Decimal("160000")})

    preview = repository.get_penetapan_detail(request.idpendataan)
    assert preview.pajakprovinsi.bbnkb == preview.pajakprovinsi.opsenbbnkb == 0
    assert preview.pajakpokok.pokokbbnkb == preview.pajakpokok.pokokpnbp == 0
    assert preview.pajakpokok.total == Decimal("213496")

    with pytest.raises(HTTPException) as mismatch:
        usecase.process_and_save_penetapan(request, "operator")
    assert mismatch.value.status_code == 422
    assert db.scalars(select(TransPenetapan)).all() == []

    corrected = request.model_copy(update={"pajakprovinsi": preview.pajakprovinsi, "pajakpokok": preview.pajakpokok})
    assessment = usecase.process_and_save_penetapan(corrected, "operator")
    amounts = db.scalars(select(TransPenetapan.tarifpajak).order_by(TransPenetapan.idpenetapan)).all()
    assert amounts == [Decimal("178496"), Decimal("35000")]

    kohir = db.get(TransDataKohir, assessment.idkohir)
    kohir.validjr = "1"
    db.commit()
    payments = PembayaranRepositoryImpl(db)
    detail = payments.get_pembayaran_detail(assessment.idpenetapan)
    assert detail.validpol == "1"
    paid = payments.process_pembayaran(
        ProcessPembayaranRequest(
            idpenetapan=assessment.idpenetapan, idkohir=assessment.idkohir,
            tglbayar=date(2026, 12, 10), jmlbayar=detail.total_bayar,
        ),
        "operator",
    )
    assert paid.statbayar == "1"
    assert (kohir.validpol, kohir.validpolby) == (None, None)


@pytest.mark.skipif(not os.getenv("PENETAPAN_TEST_DATABASE_URL"), reason="Ketetapan list uses PostgreSQL LATERAL joins")
def test_ketetapan_role_lists_use_registered_accounts(legacy_assessment, monkeypatch):
    db, usecase, request = legacy_assessment
    if db.bind.dialect.name != "postgresql":
        pytest.skip("Ketetapan list requires PostgreSQL")

    for detail in db.scalars(select(TransPendataanDet).where(TransPendataanDet.idpendataan.in_((3, 4)))):
        detail.idpendataan = 1
    db.flush()
    for record_id in (3, 4):
        db.delete(db.get(TransPendataan, record_id))
    db.commit()
    assessment = usecase.process_and_save_penetapan(request, "admin-upt")
    revenue_names = dict(enumerate((
        "Pajak Kendaraan Bermotor", "Bea Balik Nama Kendaraan Bermotor",
        "Sumbangan Wajib Dana Kecelakaan Lalu Lintas Jalan", "Penerimaan Negara Bukan Pajak",
    ), 1))
    for revenue_id, name in revenue_names.items():
        db.get(MasterJnsPendapatan, revenue_id).nmjnspendapatan = name
    for idpenetapan, idwpdata in ((300001, 1), (300002, 2), (300003, 3), (300004, 4)):
        db.add(TransPenetapan(
            idpenetapan=idpenetapan, idkohir=26080744, idwpdata=idwpdata,
            tglpenetapan=date(2026, 12, 14), tgljatuhtempo=date(2026, 12, 14),
            uruttgl=1, tarifpajak=100, denda=10, statbayar="0", status="1", kdflow="11",
            updated_at=datetime(2026, 12, 14, 12),
        ))
    db.flush()

    schema = db.bind.get_execution_options()["schema_translate_map"]["public"]
    monkeypatch.setattr(
        "app.infrastructure.repositories.ketetapan_repository_impl.PENETAPAN_OMZET",
        table(PENETAPAN_OMZET.name, *(column(field.name, field.type) for field in PENETAPAN_OMZET.c), schema=schema),
    )
    db.connection().exec_driver_sql(f"""
        CREATE VIEW {schema}.vw_penetapanomzet AS
        SELECT p.*, wp.idwp AS wpid, wp.namabadan, wp.namapemilik, wp.kdplat AS vwplat,
               wp.kdguna AS vwguna, j.kdrek AS koderek, j.nmjnspendapatan AS jenis,
               NULL::text AS nmlokasikend, ''::text AS jatuhtempo, ''::text AS n_ispaid,
               COALESCE(p.jmlbayar, 0) AS jbayar
        FROM {schema}.transpenetapan p
        JOIN {schema}.masterwpdata d ON p.idwpdata = d.idwpdata
        JOIN {schema}.masterwp wp ON d.idwp = wp.idwp
        JOIN {schema}.masterjnspendapatan j ON d.idjnsd = j.idjnsd
    """)

    ketetapan = KetetapanUsecase(KetetapanRepositoryImpl(db))
    for role, account, revenue_id in (
        ("jr", "4.9.9.02", 3), ("adminjr", "4.9.9.02", 3), ("polisi", "4.9.9.01", 4), ("adminpol", "4.9.9.01", 4),
    ):
        result = ketetapan.get_list(
            nopol="DB-1234/AB", idkohir="26080744", kdgroup=role, is_match=True,
            tglproses_awal=date(2026, 12, 14), tglproses_akhir=date(2026, 12, 14),
        )
        assert result.total == 1
        assert [(item.idpenetapan, item.koderek) for item in result.data] == [(300000 + revenue_id, account)]
        assert result.data[0].jenis == revenue_names[revenue_id]
        charge_on_pkb_account = ketetapan.get_list(idkohir=str(assessment.idkohir), kdgroup=role)
        assert charge_on_pkb_account.total == 0
        assert charge_on_pkb_account.data == []

    admin = ketetapan.get_list(idkohir=str(assessment.idkohir), kdgroup="adminupt")
    assert admin.total == 2
    assert [item.koderek for item in admin.data] == ["4.1.1.01", "4.1.1.03"]
    assert [item.jenis for item in admin.data] == [revenue_names[1], revenue_names[2]]


@pytest.mark.parametrize("mixed", [False, True])
def test_ketetapan_detail_and_calculation_use_logged_in_users_component(legacy_assessment, mixed):
    db, usecase, request = legacy_assessment
    if mixed:
        for detail_id, principal in ((31, 35000), (41, 100000), (42, 60000)):
            detail = db.get(TransPendataanDet, detail_id)
            detail.idpendataan = 1
            detail.tarifpajak = principal
        db.flush()
        for record_id in (3, 4):
            db.delete(db.get(TransPendataan, record_id))
        db.commit()
    assessment = usecase.process_and_save_penetapan(request, "operator")
    fallback = TransPenetapan(
        idkohir=26080744, nokohir="26200000", idwpdata=1, uruttgl=1,
        tarifpajak=100, denda=10, statbayar="0", status="1",
    )
    db.add(fallback)
    rates = {field.name: Decimal("2") for field in JnsPlat.__table__.columns if isinstance(field.type, Numeric)}
    db.add(JnsPlat(kdplat="H", plat="Hitam", pu="0", platjr=1, snid="1", **rates))
    ketetapan = KetetapanUsecase(KetetapanRepositoryImpl(db))
    calculation = CalculateDendaRequest(tgl_hitung=date(2026, 9, 10))

    for role, account, principal, penalty in (
        ("AdminUPT", "4.1.1.01", 178496, 3570), ("JR", "4.9.9.02", 35000, 8000),
        ("AdminJR", "4.9.9.02", 35000, 8000),
        ("Polisi", "4.9.9.01", 160000, 0), ("AdminPol", "4.9.9.01", 160000, 0),
    ):
        db.add(AppUser(userid=role, kdgroup=role, kdtahap=""))
        db.flush()
        token = APPUSER_SESSIONS.create(role, timedelta(minutes=1))
        try:
            credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
            kdgroup = _get_list_kdgroup(credentials=credentials, db=db)
            data = get_ketetapan_detail(assessment.idpenetapan, ketetapan, kdgroup)["data"]
            assert (data["kdrek"], data["tarifpajak"]) == (account, Decimal(principal))
            calculated = hitung_denda(assessment.idpenetapan, calculation, ketetapan, kdgroup)["data"]
            assert calculated["idpenetapan"] == data["idpenetapan"]
            assert calculated["denda"] == Decimal(penalty)
            if role == "AdminUPT":
                bbn_id = db.scalar(select(TransPenetapan.idpenetapan).where(
                    TransPenetapan.idkohir == assessment.idkohir, TransPenetapan.idwpdata == 2,
                ))
                assert hitung_denda(bbn_id, calculation, ketetapan, kdgroup)["data"]["denda"] == Decimal("29868")
            if role != "AdminUPT":
                assert calculated["tarif"]["opsdnumpkb"] is None
                assert (data["opsprov"], data["opskota"]) == (0, 0)
                fallback_data = get_ketetapan_detail(fallback.idpenetapan, ketetapan, kdgroup)["data"]
                assert fallback_data["kdrek"] is None
                assert (fallback_data["tarifpajak"], fallback_data["denda"]) == (0, 0)
                fallback_calculation = hitung_denda(fallback.idpenetapan, calculation, ketetapan, kdgroup)["data"]
                assert fallback_calculation["denda"] == 0
        finally:
            APPUSER_SESSIONS.revoke(token)

    result = PembayaranRepositoryImpl(db).change_validation(assessment.idpenetapan, "AdminJR", "jr", False)
    assert result.value == "1" and db.get(TransDataKohir, assessment.idkohir).validjrby == "AdminJR"


def test_process_saves_legacy_kohir_spt_links_and_history(legacy_assessment):
    db, usecase, request = legacy_assessment
    response = usecase.process_and_save_penetapan(request, "operator")

    assessments = db.scalars(select(TransPenetapan).order_by(TransPenetapan.nokohir)).all()
    assert response.idpenetapan == assessments[0].idpenetapan
    assert (response.idkohir, response.nokohir) == (26080745, "26209751")
    assert [row.nokohir for row in assessments] == ["26209751", "26209752", "26209753", "26209754"]
    assert {(row.idkohir, row.uruttgl, row.statbayar, row.status) for row in assessments} == {(26080745, 1, "0", RecordStatus.ACTIVE.value)}
    assert [(row.jmlomzetawal, row.tarifpajak, row.opsid, row.opsprov, row.opskota) for row in assessments] == [
        (11900000, 178496, "8203", 107528, 70968),
        (11900000, 1493402, "8203", 899640, 593762),
        (35000, 35000, "8200", 0, 0),
        (160000, 160000, "8200", 0, 0),
    ]
    kohir = db.get(TransDataKohir, response.idkohir)
    assert (kohir.idupt, kohir.skrupt, kohir.validjr, kohir.validpol) == (626, "00160518", None, None)
    assessment_by_spt = {row.idwpdata: (row.idpenetapan, row.nokohir) for row in assessments}
    for detail in db.scalars(select(TransPendataanDet)):
        assert (detail.idpenetapan, detail.nokohir) == assessment_by_spt[detail.idpendataan]
        assert detail.updated_by == "operator"
    assert usecase.get_pending_spt_by_nopol("DB1234AB", idupt=626) == []
    wp = db.get(MasterWp, 1)
    assert (wp.lastskp, wp.awalskp, wp.akhirskp, wp.tglskp) == (
        "26080745", date(2026, 9, 4), date(2027, 9, 4), date(2026, 9, 4),
    )
    before, after = db.scalars(select(MasterHistory).order_by(MasterHistory.idhistory)).all()
    assert [(row.kdhist, row.lastskp, row.userupdhist) for row in (before, after)] == [
        ("sk1", "25080000", "operator"), ("sk2", "26080745", "operator"),
    ]

    with pytest.raises(HTTPException) as error:
        usecase.process_and_save_penetapan(request.model_copy(update={"idpendataan": 3, "idwpdata": 3}), "operator")
    assert error.value.status_code == 409
    assert db.get(TransactionControl, "NOKOHIR").lastnum == 209754


def test_process_rolls_back_assessments_links_and_counters_together(legacy_assessment):
    db, usecase, request = legacy_assessment
    if db.bind.dialect.name == "sqlite":
        db.connection().exec_driver_sql(
            "CREATE TEMP TRIGGER reject_history BEFORE INSERT ON masterhistory WHEN NEW.kdhist = 'sk2' "
            "BEGIN SELECT RAISE(ABORT, 'history_failed'); END"
        )
    else:
        table = MasterHistory.__table__.to_metadata(MetaData(), schema=db.bind.get_execution_options()["schema_translate_map"][None])
        db.connection().exec_driver_sql(
            f"ALTER TABLE {table.fullname} ADD CONSTRAINT history_failed CHECK (kdhist <> 'sk2')"
        )
    with pytest.raises(IntegrityError, match="history_failed"):
        usecase.process_and_save_penetapan(request, "operator")

    assert db.scalars(select(TransPenetapan)).all() == []
    assert db.scalars(select(MasterHistory)).all() == []
    assert db.get(TransDataKohir, 26080745) is None
    assert db.get(TransPendataanDet, 11).idpenetapan is None
    assert db.get(TransPendataan, 1).status == "1"
    assert db.get(TransactionControl, "KOHIRID").lastnum == 80740
    assert db.get(TransactionControl, "NOKOHIR").lastnum == 209750
    assert db.get(TransactionControl, "SKRUPT:626") is None
    assert db.get(MasterWp, 1).lastskp == "25080000"


@pytest.mark.parametrize("imported", [False, True])
def test_grouped_assessment_bills_each_spt_once(legacy_assessment, imported):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    db.add(AppUser(userid="operator", kdgroup="jr", kdtahap="", idupt=626))
    db.add(MasterPegawai(idpegawai=1, nip="1", nama="Bendahara", idupt=626, status="1"))
    db.add(MasterBendahara(idbend=34, idpegawai=1, idbank=1, norek="", namarek="", jnsbend="1", status="1"))
    db.flush()
    ketetapan = KetetapanRepositoryImpl(db)
    components = db.scalars(select(TransPenetapan).order_by(TransPenetapan.idpenetapan)).all()
    for row in components:
        denda = Decimal("10710") if row.idpenetapan == assessment.idpenetapan else Decimal("0")
        ketetapan.update_denda(row.idpenetapan, denda, request.tglpenetapan, current_user="operator")
    if imported:
        for row in components:
            row.opsid = None

    db.get(TransDataKohir, assessment.idkohir).validpol = "1"
    db.commit()
    payment = PembayaranRepositoryImpl(db)
    detail = payment.get_pembayaran_detail(assessment.idpenetapan)
    assert detail.total_bayar == Decimal("1877608")
    assert detail.pajakprovinsi["pkb"] == Decimal("107528")
    assert detail.pajakprovinsi["bbnkb"] == Decimal("899640")
    assert detail.pajakpokok["pokok_swdkllj"] == Decimal("35000")
    assert detail.pajakpokok["pokok_pnbp"] == Decimal("160000")

    posting = ProcessPembayaranRequest(
        idpenetapan=assessment.idpenetapan, idkohir=assessment.idkohir,
        tglbayar=date(2026, 12, 10), jmlbayar=detail.total_bayar, idbendahara=34,
    )
    db.get(MasterUpt, 626).idkabkota = 3
    for area in (3, 4):
        db.add(MasterKabKota(idkabkota=area, idprovinsi=1, nmkabkota=str(area),
                             akronim=str(area), ibukota="-", status="1", bpkbid="1"))
    db.flush()
    db.add_all([TransPengajuan(idpengajuan=area, idwp=1, idkabkota=area) for area in (3, 4)])
    db.commit()
    with pytest.raises(HTTPException) as mismatch:
        payment.process_pembayaran(posting.model_copy(update={"jmlbayar": Decimal("1")}), "operator")
    assert mismatch.value.status_code == 422
    assert db.get(TransactionControl, "NOSSPD").lastnum == 208998

    assert db.get(TransPengajuan, 3) is not None
    paid = payment.process_pembayaran(posting, current_user="operator")
    assert db.get(TransPengajuan, 3) is None
    assert db.get(TransPengajuan, 4) is not None
    assert paid.statbayar == "1"
    assert paid.jmlbayar == detail.total_bayar
    db.add(AppUser(userid="outside", kdgroup="penerimaan", kdtahap="", idupt=627))
    db.commit()
    for action in (
        lambda: payment.cetak_pembayaran(CetakPembayaranRequest(kodebayar=paid.kodebayar), "outside"),
        lambda: payment.get_pembayaran_detail(assessment.idpenetapan, current_user="outside"),
        lambda: payment.batal_pembayaran(assessment.idpenetapan, "outside"),
    ):
        with pytest.raises(HTTPException) as forbidden:
            action()
        assert forbidden.value.status_code == 403
    bill = payment.cetak_pembayaran(CetakPembayaranRequest(kodebayar=paid.kodebayar), "operator")
    assert bill.total_bayar == paid.jmlbayar
    assert bill.bendahara == "Bendahara"
    journal = db.scalars(select(TransPembayaran).order_by(TransPembayaran.idbayar)).all()
    assert [(row.nourut, row.nokohir, row.jmlbayar, row.jmlbayardenda, row.nosspd) for row in journal] == [
        (1, "26209751", 178496, 10710, "T26208999"),
        (1, "26209752", 1493402, 0, "T26209000"),
        (1, "26209753", 35000, 0, "T26209001"),
        (1, "26209754", 160000, 0, "T26209002"),
    ]
    assert {(row.keterangan, row.idbend, row.tglbayar) for row in journal} == {
        ("2600000000", 34, datetime(2026, 12, 10)),
    }
    histories = db.scalars(select(TransStsHistory).order_by(TransStsHistory.nokohir)).all()
    assert len(histories) == len(journal)
    for hist, entry in zip(histories, journal):
        for field in ("nokohir", "idkohir", "nourut", "nosspd", "jmlbayar", "jmlbayardenda",
                      "keterangan", "transaksi", "namapenyetor", "sts", "stsdenda"):
            assert getattr(hist, field) == getattr(entry, field)
        assert hist.tglbayar == entry.tglbayar.date()
        assert hist.bendaharaid == entry.idbend
    if imported:
        db.delete(histories[0])  # Older payment with no history yet.
        db.commit()
    target = {"idbayar": journal[0].idbayar} if imported else {"idkohir": assessment.idkohir}
    payment.update_noseri(UpdateNoseriRequest(**target, noseri="2612345678"), "polisi")
    histories = db.scalars(select(TransStsHistory)).all()
    assert len(histories) == 4
    assert {row.keterangan for row in histories + journal} == {"2612345678"}
    assert {row.userupd for row in histories} == {"polisi"}
    with pytest.raises(HTTPException) as reused:
        payment._check_serial("2612345678", 2, posting.tglbayar)
    assert reused.value.status_code == 409
    with pytest.raises(HTTPException) as year:
        payment._check_serial("2512345678", 1, posting.tglbayar)
    assert year.value.status_code == 422
    assert {row.namapenyetor for row in histories + journal} == {"Pemilik"}
    assert [row.jmlbayar for row in components] == [189206, 1493402, 35000, 160000]
    assert {(row.statbayar, row.tglbayar, row.jmlkurangbayar) for row in components} == {
        ("1", posting.tglbayar, None),
    }
    posted_detail = payment.get_pembayaran_detail(assessment.idpenetapan, is_calculate_all_skp=True)
    assert (posted_detail.status, posted_detail.sudah_dibayar) == ("KB", paid.jmlbayar)
    assert len(posted_detail.pajakdetail) == 4
    assert db.get(TransactionControl, "NOSSPD").lastnum == 209002
    assert db.get(TransactionControl, "KDBYR").lastnum == 45404
    with pytest.raises(HTTPException) as duplicate:
        payment.process_pembayaran(posting, current_user="operator")
    assert duplicate.value.status_code == 409

    payment.batal_pembayaran(assessment.idpenetapan, "operator")
    assert db.scalars(select(TransPembayaran)).all() == []
    assert db.scalars(select(TransStsHistory)).all() == []
    assert {(row.statbayar, row.tglbayar, row.jmlbayar) for row in components} == {("0", None, None)}
    reposted = payment.process_pembayaran(posting, current_user="operator")
    assert db.get(TransactionControl, "NOSSPD").lastnum == 209006
    payment.sinkronisasi_bank(SynchronizePembayaranRequest(kodebayar=reposted.kodebayar, jmlbayar=reposted.jmlbayar))
    synced = payment.get_pembayaran_detail(assessment.idpenetapan)
    assert (synced.status, synced.kodebayar) == ("NTPD", reposted.kodebayar)
    assert {row.tglbayar for row in components} == {posting.tglbayar}


def test_pembayaran_detail_requires_both_validations(legacy_assessment):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    kohir = db.get(TransDataKohir, assessment.idkohir)
    payments = PembayaranUsecase(PembayaranRepositoryImpl(db))

    for validjr, validpol in ((None, None), ("1", None), ("0", "1")):
        kohir.validjr, kohir.validpol = validjr, validpol
        db.flush()
        with pytest.raises(HTTPException) as error:
            payments.get_detail(assessment.idpenetapan)
        assert error.value.status_code == 409
        assert error.value.detail == f"Data SKP {assessment.idkohir} belum divalidasi"

    kohir.validjr = kohir.validpol = "1"
    db.flush()
    detail = payments.get_detail(assessment.idpenetapan)
    assert detail.idkohir == assessment.idkohir


@pytest.mark.parametrize("target", [TransPembayaran, TransStsHistory])
def test_payment_posting_rolls_back_assessments_journal_and_counters(legacy_assessment, target):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    kohir = db.get(TransDataKohir, assessment.idkohir)
    kohir.validjr = kohir.validpol = "1"
    db.commit()

    def reject_second_entry(mapper, connection, entry):
        if entry.nokohir == "26209752":
            raise RuntimeError("reject payment journal")

    event.listen(target, "before_insert", reject_second_entry)
    try:
        with pytest.raises(RuntimeError, match="reject payment journal"):
            PembayaranRepositoryImpl(db).process_pembayaran(
                ProcessPembayaranRequest(
                    idpenetapan=assessment.idpenetapan, idkohir=assessment.idkohir,
                    tglbayar=date(2026, 12, 10), jmlbayar=Decimal("1866898"),
                ),
                "operator",
            )
    finally:
        event.remove(target, "before_insert", reject_second_entry)

    assert db.scalars(select(TransPembayaran)).all() == []
    assert db.scalars(select(TransStsHistory)).all() == []
    assert {(row.statbayar, row.jmlbayar, row.tglbayar) for row in db.scalars(select(TransPenetapan))} == {
        ("0", None, None),
    }
    assert kohir.kohirinfo is None
    assert db.get(TransactionControl, "NOSSPD").lastnum == 208998
    assert db.get(TransactionControl, "KDBYR").lastnum == 45403


def test_concurrent_payment_requests_post_only_once(legacy_assessment):
    db, usecase, request = legacy_assessment
    if db.bind.dialect.name != "postgresql":
        pytest.skip("Requires PostgreSQL row locks")
    assessment = usecase.process_and_save_penetapan(request, "operator")
    kohir = db.get(TransDataKohir, assessment.idkohir)
    kohir.validjr = kohir.validpol = "1"
    db.commit()
    posting = ProcessPembayaranRequest(
        idpenetapan=assessment.idpenetapan, idkohir=assessment.idkohir,
        tglbayar=date(2026, 12, 10), jmlbayar=Decimal("1866898"),
    )
    ready = Barrier(2)

    def post():
        with Session(db.bind, autoflush=False) as session:
            ready.wait(timeout=10)
            try:
                return PembayaranRepositoryImpl(session).process_pembayaran(posting, "operator").statbayar
            except HTTPException as error:
                return str(error.status_code)

    with ThreadPoolExecutor(max_workers=2) as executor:
        assert sorted(executor.map(lambda _: post(), range(2))) == ["1", "409"]

    assert len(db.scalars(select(TransPembayaran)).all()) == 4
    assert db.get(TransactionControl, "NOSSPD").lastnum == 209002
    assert db.get(TransactionControl, "KDBYR").lastnum == 45404


def test_pembayaran_detail_uses_stored_kohir_components_and_payment_history(legacy_assessment):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    kohir = db.get(TransDataKohir, assessment.idkohir)
    kohir.validjr = kohir.validpol = "1"
    kohir.kohirinfo = "KB"
    kohir.ntpd = "NTPD"
    wp = db.get(MasterWp, 1)
    wp.tglstnk = date(2026, 9, 1)
    wp.jnskendid, wp.kdguna, wp.kendke = "A04", "01", 2
    wp.idmerk, wp.tipe, wp.tahunbuat = 1, "TYPE", 2020
    db.add_all([
        JnsGuna(kdguna="01", guna="Pribadi", groupbpkb="", progresif=2),
        JnsJr(jnsjrid="01", kodejr="01", goljns="01", pu="P", roda=4),
        JnsKendaraan(jnskendid="A04", jnskend="Mobil", katid="K", jnsjrid="01"),
        JnsTarif(kdjnstarif="001", nmjnstarif="Tarif", idupt=626, jnskendid="A04"),
        JnsProgresif(kdprogresif=2, progresifr2=3, progresifr4=4),
        MasterTarif(idtarif=1, kdjnstarif="001", namatarif="TYPE", idmerk=1, thnbuat=2020, status="1"),
    ])
    components = db.scalars(select(TransPenetapan).order_by(TransPenetapan.idpenetapan)).all()
    for component in components:
        component.opsid = None  # Imported components can predate opsen.
        component.opsprov = component.opskota = Decimal("0")
        component.jmlkurangbayar = Decimal("100")
    pkb, bbn, swd, pnbp = components
    bbn.denda = Decimal("20")
    bbn.kenaikan = Decimal("5")
    swd.denda = Decimal("10")
    db.add(TransPenetapan(
        idkohir=26080744, nokohir="26209750", idwpdata=1, uruttgl=1, tarifpajak=999999,
        statbayar="0", status="1", jmlkurangbayar=999999,
    ))
    db.add_all([
        TransPembayaran(
            idbayar=index, idkohir=idkohir, nokohir=nokohir, nourut=index,
            tglbayar=datetime(2026, 9, index), jmlbayar=amount, jmlbayardenda=denda,
            transaksi="T", nosspd="", namapenyetor="", keterangan=serial, idbend=0,
        )
        for index, (idkohir, nokohir, amount, denda, serial) in enumerate([
            (kohir.idkohir, pkb.nokohir, 100, 5, "PKB-1"),
            (kohir.idkohir, pkb.nokohir, 200, 10, "PKB-2"),
            (kohir.idkohir, bbn.nokohir, 300, 15, "BBN"),
            (26080744, "26209750", 99999, 9999, "OTHER"),
        ], 1)
    ])
    db.flush()
    repository = PembayaranRepositoryImpl(db)
    detail = repository.get_pembayaran_detail(pnbp.idpenetapan)

    assert (detail.idpenetapan, detail.nokohir) == (pnbp.idpenetapan, pnbp.nokohir)
    assert detail.skrupt == kohir.skrupt
    assert (detail.kodebayar, detail.ntpd) == ("KB", "NTPD")
    assert detail.data_kendaraan["tglstnk"] == date(2026, 9, 1)
    assert (detail.namatarif, detail.progresif) == ("TYPE", Decimal("6"))
    assert (detail.jmlkurangbayar, detail.jmlbayar, detail.jmlbayardenda) == (400, 600, 30)
    assert [item["komponen"] for item in detail.pajakdetail] == ["pkb", "bbn", "swd", "pnbp"]
    assert [item["noseri"] for item in detail.pajakdetail] == ["PKB-2", "BBN", None, None]
    assert detail.pajakdetail[1]["kenaikan"] == Decimal("5")
    assert detail.pajakpokok == {
        "pokok_pkb": 178496, "pokok_bbnkb": 1493402, "pokok_swdkllj": 35000,
        "pokok_pnbp": 160000, "grand_total": 1866898,
    }
    assert detail.total_bayar == Decimal("1866933")


@pytest.mark.parametrize(
    ("group", "idwpdata", "expected_jr", "expected_pol"),
    [
        (" POLISI ", 4, (None, None), ("1", "editor")),
        ("adminpol", 4, (None, None), ("1", "editor")),
        ("jr", 3, ("1", "editor"), (None, None)),
        ("adminupt", 1, (None, None), (None, None)),
    ],
)
def test_update_denda_marks_the_editors_validation_on_the_selected_kohir(
    legacy_assessment, group, idwpdata, expected_jr, expected_pol,
):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    db.add(AppUser(userid="editor", kdgroup=group, kdtahap=""))
    db.flush()
    components = db.scalars(select(TransPenetapan).order_by(TransPenetapan.idwpdata)).all()
    selected = next(row for row in components if row.idwpdata == idwpdata)
    ketetapan = KetetapanUsecase(KetetapanRepositoryImpl(db))

    result = ketetapan.update_denda(
        selected.idpenetapan,
        UpdateDendaRequest(denda=1000, tgldenda=datetime(2026, 12, 9)),
        "editor",
    )

    assert result.idpenetapan == selected.idpenetapan
    assert [row.denda for row in components] == [1000 if row is selected else 0 for row in components]
    kohir = db.get(TransDataKohir, assessment.idkohir)
    assert (kohir.validjr, kohir.validjrby) == expected_jr
    assert (kohir.validpol, kohir.validpolby) == expected_pol
    older = db.get(TransDataKohir, 26080744)
    assert (older.validjr, older.validpol) == (None, None)


@pytest.mark.parametrize(("method", "group"), [("validasi_polisi", "jr"), ("validasi_jr", "polisi")])
def test_payment_validation_propagates_role_denial_to_api(legacy_assessment, method, group):
    db, _, _ = legacy_assessment
    db.add(AppUser(userid="other-user", kdgroup=group, kdtahap=""))
    db.flush()
    usecase = PembayaranUsecase(PembayaranRepositoryImpl(db))

    with pytest.raises(AccessDeniedError) as exc:
        getattr(usecase, method)(123, "other-user")
    assert exc.value.message == "Anda tidak memiliki Hak Akses"


def test_validasi_jr_separates_read_and_approval():
    routes = [route for route in pembayaran_router.routes if route.path.endswith("/validasi-jr")]
    assert [route.methods for route in routes] == [{"GET"}, {"PATCH"}]


def test_validasi_jr_reads_swd_without_changing_approval_or_fines(legacy_assessment):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    db.add(AppUser(userid="jr-user", kdgroup="jr", kdtahap=""))
    pkb, _, swd, _ = db.scalars(
        select(TransPenetapan).where(TransPenetapan.idkohir == assessment.idkohir)
        .order_by(TransPenetapan.idwpdata)
    ).all()
    swd.denda = Decimal("500")
    db.commit()
    repository = PembayaranRepositoryImpl(db)
    kohir = db.get(TransDataKohir, assessment.idkohir)
    before = (kohir.validjr, kohir.validjrby, kohir.updated_by, kohir.updated_at)
    token = APPUSER_SESSIONS.create("jr-user", timedelta(minutes=1))
    try:
        http_request = SimpleNamespace(headers={"authorization": f"Bearer {token}"})
        result = validasi_jr(pkb.idpenetapan, http_request, PembayaranUsecase(repository))
    finally:
        APPUSER_SESSIONS.revoke(token)
    expected = get_ketetapan_detail(pkb.idpenetapan, KetetapanUsecase(KetetapanRepositoryImpl(db)), "jr")
    assert result == expected
    data = result["data"]
    assert (data["idpenetapan"], data["kdrek"]) == (swd.idpenetapan, "4.9.9.02")
    assert (data["tarifpajak"], data["denda"]) == (35000, 500)
    assert repository.validasi_jr(pkb.idpenetapan, "jr-user").dict() == data
    db.refresh(kohir)
    assert (kohir.validjr, kohir.validjrby, kohir.updated_by, kohir.updated_at) == before
    assert kohir.validpol != "1"
    assert swd.denda == 500


@pytest.mark.parametrize(("missing", "expected"), [(True, 404), (False, 422)])
def test_validasi_jr_requires_an_unpaid_swd(legacy_assessment, missing, expected):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    db.add(AppUser(userid="jr-user", kdgroup="jr", kdtahap=""))
    pkb, _, swd, _ = db.scalars(
        select(TransPenetapan).where(TransPenetapan.idkohir == assessment.idkohir)
        .order_by(TransPenetapan.idwpdata)
    ).all()
    if missing:
        swd.idkohir = 26080744
    else:
        swd.statbayar = "1"
    db.commit()

    with pytest.raises(HTTPException) as exc:
        PembayaranRepositoryImpl(db).validasi_jr(pkb.idpenetapan, "jr-user")
    assert exc.value.status_code == expected
    assert db.get(TransDataKohir, assessment.idkohir).validjr != "1"


def test_validasi_polisi_resets_only_the_linked_pnbp_fine(legacy_assessment):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    db.add(AppUser(userid="officer", kdgroup="polisi", kdtahap=""))
    pkb, bbn, swd, pnbp = db.scalars(
        select(TransPenetapan).where(TransPenetapan.idkohir == assessment.idkohir)
        .order_by(TransPenetapan.idwpdata)
    ).all()
    for row in (pkb, bbn, swd, pnbp):
        row.denda = Decimal("500")
    pnbp.jmlkurangbayar = pnbp.tarifpajak + 500
    db.commit()

    repository = PembayaranRepositoryImpl(db)
    result = repository.validasi_polisi(pkb.idpenetapan, "officer")

    assert result.idpenetapan == pkb.idpenetapan
    assert [row.denda for row in (pkb, bbn, swd, pnbp)] == [500, 500, 500, 0]
    assert pnbp.jmlkurangbayar == pnbp.tarifpajak
    kohir = db.get(TransDataKohir, assessment.idkohir)
    assert pnbp.tglkurangbayar == kohir.tglkurangbayar == date.today()
    assert (kohir.validpol, kohir.validpolby) == ("1", "officer")
    with pytest.raises(HTTPException) as exc:
        repository.validasi_polisi(pkb.idpenetapan, "officer")
    assert exc.value.status_code == 409


@pytest.mark.parametrize(("missing", "expected"), [(True, 404), (False, 422)])
def test_validasi_polisi_requires_an_unpaid_pnbp(legacy_assessment, missing, expected):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    db.add(AppUser(userid="officer", kdgroup="polisi", kdtahap=""))
    pkb, _, _, pnbp = db.scalars(
        select(TransPenetapan).where(TransPenetapan.idkohir == assessment.idkohir)
        .order_by(TransPenetapan.idwpdata)
    ).all()
    if missing:
        pnbp.idkohir = 26080744
    else:
        pnbp.statbayar = "1"
    db.commit()

    with pytest.raises(HTTPException) as exc:
        PembayaranRepositoryImpl(db).validasi_polisi(pkb.idpenetapan, "officer")
    assert exc.value.status_code == expected
    assert db.get(TransDataKohir, assessment.idkohir).validpol != "1"


def test_pembayaran_list_paginates_kohir_with_multiple_components(legacy_assessment, monkeypatch):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    schema = db.bind.get_execution_options()["schema_translate_map"]["public"]
    prefix = f"{schema}." if schema else ""
    monkeypatch.setattr(
        "app.infrastructure.repositories.pembayaran_repository_impl.PENETAPAN_OMZET",
        table(
            PENETAPAN_OMZET.name,
            *(column(field.name, field.type) for field in PENETAPAN_OMZET.c),
            schema=schema,
        ),
    )
    db.connection().exec_driver_sql(f"""
        CREATE VIEW {prefix}vw_penetapanomzet AS
        SELECT p.idpenetapan, p.idkohir, p.nokohir, p.tglpenetapan, p.tgljatuhtempo, p.tglbayar,
               p.statbayar, p.tarifpajak + COALESCE(p.denda, 0) + COALESCE(p.kenaikan, 0) AS harusbayar,
               wp.idwp AS wpid, wp.objekbadanno, wp.namabadan, wp.namapemilik,
               wp.insidentil AS vwins, wp.idkecamatan AS lokasikend, j.parentid,
               CASE WHEN k.validjr IS NULL THEN 'Belum' ELSE 'Valid' END AS vwvjr,
               CASE WHEN k.validpol IS NULL THEN 'Belum' ELSE 'Valid' END AS vwvpol
        FROM {prefix}transpenetapan p
        JOIN {prefix}masterwpdata d ON p.idwpdata = d.idwpdata
        JOIN {prefix}masterwp wp ON d.idwp = wp.idwp
        JOIN {prefix}masterjnspendapatan j ON d.idjnsd = j.idjnsd
        JOIN {prefix}transdatakohir k ON p.idkohir = k.idkohir
    """)
    for revenue in db.scalars(select(MasterJnsPendapatan)):
        revenue.parentid = 1
    wp = db.get(MasterWp, 1)
    wp.idkecamatan = 301
    wp.nopollama = "DB0001AB"
    db.get(MasterUpt, 626).idkabkota = 3
    db.get(TransDataKohir, assessment.idkohir).validjr = "0"
    db.add(MasterKecamatan(
        idkecamatan=301, idkabkota=3, nmkecamatan="Kecamatan", alamat="", telepon="", status="1",
    ))
    payments = PembayaranUsecase(PembayaranRepositoryImpl(db))
    filters = dict(nopol="DB1234AB", is_match=True, idupt=626)
    db.flush()

    page = payments.get_list(**filters)
    assert page.total == 1
    assert [(item.idkohir, item.nokohir) for item in page.data] == [
        (assessment.idkohir, assessment.nokohir),
    ]
    assert payments.get_list(**filters, nomor_lama="DB0001AB").total == 1
    item = page.data[0]
    assert (item.validjr, item.validpol) == ("Valid", "Belum")
    assert item.allow_calculate is True
    assert item.status == "-"

    older = TransPenetapan(
        idkohir=26080744, nokohir="26209750", idwpdata=1, uruttgl=1, tarifpajak=100,
        statbayar="1", status="2", updated_at=datetime(2026, 9, 3),
    )
    db.add(older)
    db.add_all([
        TransPembayaran(
            idbayar=payment_id, idkohir=assessment.idkohir, nokohir=assessment.nokohir,
            nourut=payment_id, tglbayar=datetime(2026, 9, 4), jmlbayar=100, jmlbayardenda=0,
            transaksi="1", nosspd="", namapenyetor="", keterangan=serial, idbend=1,
        )
        for payment_id, serial in [(1, "SER1"), (2, "SER2")]
    ])
    db.flush()

    first = payments.get_list(**filters, limit=1)
    second = payments.get_list(**filters, page=2, limit=1)
    assert first.total == second.total == 2
    assert [(item.idkohir, item.noseri) for item in first.data] == [(assessment.idkohir, "SER1")]
    assert [item.idkohir for item in second.data] == [older.idkohir]
    assert (first.data[0].status, second.data[0].status) == ("KB", "-")
    assert second.data[0].validpol == "Valid"
    assert second.data[0].allow_calculate is False
    empty_page = payments.get_list(**filters, page=3, limit=1)
    assert empty_page.total == 2
    assert empty_page.data == []

    db.get(TransDataKohir, assessment.idkohir).ntpd = "NTPD123"
    db.flush()
    assert payments.get_list(**filters, limit=1).data[0].status == "NTPD"

    db.get(TransPembayaran, 2).stsdenda = "STS123"
    db.flush()
    assert payments.get_list(**filters, limit=1).data[0].status == "SSPD"

    for legacy_status, allowed in (("N", True), ("Y", False)):
        older.statbayar = legacy_status
        db.flush()
        legacy = payments.get_list(**filters, nokohir=older.nokohir)
        assert legacy.data[0].allow_calculate is allowed

    component = payments.get_list(**filters, nokohir="26209754")
    assert component.total == 1
    assert [(item.idkohir, item.nokohir) for item in component.data] == [
        (assessment.idkohir, "26209754"),
    ]
    assert component.data[0].status == "-"
    db.add(TransStsHistory(
        nokohir="26209754", idkohir=assessment.idkohir, nourut=1, sts=123,
        keterangan="", bendaharaid=1,
    ))
    db.flush()
    assert payments.get_list(**filters, nokohir="26209754").data[0].status == "SSPD"

    first_component = db.get(TransPenetapan, assessment.idpenetapan)
    first_component.denda = Decimal("1000")
    first_component.kenaikan = Decimal("500")
    db.flush()

    calculated = payments.calculate(" DB1234AB ")
    assert [item.idkohir for item in calculated] == [assessment.idkohir] * 4
    assert [item.harusbayar for item in calculated] == [
        Decimal("179996"), Decimal("1493402"), Decimal("35000"), Decimal("160000"),
    ]
    assert {(item.validjr, item.validpol) for item in calculated} == {("Valid", "Belum")}
    assert payments.calculate("DB1234") == []
    response = calculate_pembayaran(nopol="DB1234AB", usecase=payments)
    assert isinstance(response["total_harusbayar"], str)
    assert Decimal(response["total_harusbayar"]) == Decimal("1868398")
    assert len(response["data"]) == 4
    assert calculate_pembayaran(nopol="DB1234", usecase=payments)["total_harusbayar"] == "0"

    older.statbayar = "N"
    db.flush()
    assert payments.calculate("DB1234AB")[0].idkohir == older.idkohir
    assert payments.calculate("DB1234AB")[0].validpol == "Valid"


def test_delete_without_prior_skp_clears_fields_without_new_history(legacy_assessment):
    db, usecase, request = legacy_assessment
    response = usecase.process_and_save_penetapan(request, "operator")
    db.delete(db.get(TransDataKohir, 26080744))
    db.query(MasterHistory).delete()
    db.commit()
    KetetapanRepositoryImpl(db).delete_ketetapan(response.idpenetapan, "operator")
    wp = db.get(MasterWp, 1)
    assert (wp.lastskp, wp.tglskp, wp.awalskp, wp.akhirskp) == (None, None, None, None)
    assert db.query(MasterHistory).count() == 0


def test_delete_assessment_removes_group_and_restores_latest_skp(legacy_assessment):
    db, usecase, request = legacy_assessment
    response = usecase.process_and_save_penetapan(request, "operator")
    for row in db.scalars(select(MasterWpData)):
        row.tglpendataan = request.tglpenetapan
    assessment_ids = set(db.scalars(select(TransPenetapan.idpenetapan)).all())
    pendataan_count = len(db.scalars(select(TransPendataan.idpendataan)).all())
    detail_count = len(db.scalars(select(TransPendataanDet.idpendataandet)).all())
    KetetapanRepositoryImpl(db).delete_ketetapan(response.idpenetapan, "operator")

    assert db.get(TransDataKohir, response.idkohir) is None
    assert db.scalars(select(TransPenetapan)).all() == []
    archived_assessments = db.scalars(select(TransHistPenetapan)).all()
    archived_pendataan = db.scalars(select(TransHistPendataan)).all()
    archived_details = db.scalars(select(TransHistPendataanDet)).all()
    assert {row.idpenetapan for row in archived_assessments} == assessment_ids
    assert len(archived_pendataan) == pendataan_count
    assert len(archived_details) == detail_count
    assert {row.histid for row in archived_pendataan} == {"skp"}
    assert {row.histid for row in archived_details} == {"skp"}
    assert {row.status for row in archived_pendataan} == {"1"}
    assert {row.status for row in archived_assessments} == {"1"}
    assert all(row.idpenetapan is not None and row.nokohir is not None for row in archived_details)
    assert db.scalars(select(TransPendataan)).all() == []
    assert db.scalars(select(TransPendataanDet)).all() == []
    assert all(row.tglpendataan is None for row in db.scalars(select(MasterWpData)))
    assert usecase.get_pending_spt_by_nopol("DB1234AB", idupt=626) == []
    assert db.get(MasterWp, 1).lastskp == "26080744"
    assert [row.kdhist for row in db.scalars(select(MasterHistory).order_by(MasterHistory.idhistory))] == [
        "sk1", "sk2", "sk3", "sk2",
    ]


def test_postgres_concurrent_spt_requests_create_one_kohir(legacy_assessment):
    db, _, request = legacy_assessment
    if db.bind.dialect.name != "postgresql":
        pytest.skip("Concurrent row locks require PostgreSQL")

    def process(selected_id):
        with Session(db.bind, autoflush=False) as worker:
            usecase = PenetapanUsecase(PenetapanRepositoryImpl(worker))
            payload = request.model_copy(update={"idpendataan": selected_id, "idwpdata": selected_id})
            try:
                return usecase.process_and_save_penetapan(payload, "operator").idkohir
            except HTTPException as error:
                return error.status_code

    with ThreadPoolExecutor(max_workers=2) as workers:
        result = set(workers.map(process, (1, 3)))
    assert result == {26080745, 409}
    assert len(db.scalars(select(TransPenetapan)).all()) == 4
    assert db.get(TransactionControl, "NOKOHIR").lastnum == 209754


def test_grouped_spts_use_their_detail_codes_and_keep_a_newer_skp(legacy_assessment):
    db, usecase, request = legacy_assessment
    for row in db.scalars(select(TransPendataan)):
        row.idwpdata = 1
    wp = db.get(MasterWp, 1)
    wp.akhirskp = date(2028, 9, 4)
    db.commit()

    response = usecase.process_and_save_penetapan(request, "operator")
    assessments = db.scalars(select(TransPenetapan).order_by(TransPenetapan.nokohir)).all()

    assert [row.tarifpajak for row in assessments] == [178496, 1493402, 35000, 160000]
    assert {row.idkohir for row in assessments} == {response.idkohir}
    assert [row.idwpdata for row in assessments] == [1, 2, 3, 4]
    spts = db.scalars(select(TransPendataan).order_by(TransPendataan.idpendataan)).all()
    assert [row.idwpdata for row in spts] == [1, 2, 3, 4]
    for detail in db.scalars(select(TransPendataanDet)):
        assert detail.idpenetapan == assessments[detail.idpendataan - 1].idpenetapan
    assert wp.lastskp == "25080000"
    assert wp.akhirskp == date(2028, 9, 4)
    assert db.scalars(select(MasterHistory)).all() == []


@pytest.mark.parametrize("role,component", [("jr", "jr"), ("adminjr", "jr"), ("adminpol", "polisi")])
def test_approval_and_reversal_are_scoped_and_persist(legacy_assessment, role, component):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    db.add(AppUser(userid="reviewer", kdgroup=role, kdtahap=""))
    db.commit()
    payment = PembayaranRepositoryImpl(db)
    other = "polisi" if component == "jr" else "jr"
    with pytest.raises(AccessDeniedError):
        payment.change_validation(assessment.idpenetapan, "reviewer", other, False)
    result = payment.change_validation(assessment.idpenetapan, "reviewer", component, False)
    field = "validjr" if component == "jr" else "validpol"
    assert result.field == field and result.value == "1"
    db.expire_all()
    header = db.get(TransDataKohir, assessment.idkohir)
    assert getattr(header, field) == "1" and getattr(header, field + "by") == "reviewer"
    with pytest.raises(HTTPException) as repeated:
        payment.change_validation(assessment.idpenetapan, "reviewer", component, False)
    assert repeated.value.status_code == 409
    header.kohirinfo = "BILLED"
    db.commit()
    with pytest.raises(HTTPException) as billed:
        payment.change_validation(assessment.idpenetapan, "reviewer", component, True)
    assert billed.value.status_code == 409 and getattr(header, field) == "1"
    header.kohirinfo = None
    db.commit()
    payment.change_validation(assessment.idpenetapan, "reviewer", component, True)
    db.expire_all()
    assert getattr(header, field) is None and getattr(header, field + "by") is None


def test_wrong_office_and_invalid_dates_do_not_allocate_skp(legacy_assessment):
    db, usecase, request = legacy_assessment
    other = PenetapanRepositoryImpl(db, idupt=627)
    assert other.get_penetapan_detail(request.idpendataan) is None
    with pytest.raises(HTTPException) as wrong_office:
        other.save_penetapan(request, "operator")
    assert wrong_office.value.status_code == 404
    future = date.today() + timedelta(days=2)
    for changes in ({"tglpenetapan": future, "tgljatuhtempo": future},
                    {"tgljatuhtempo": request.tglpenetapan - timedelta(days=1)}):
        with pytest.raises(HTTPException) as invalid:
            usecase.process_and_save_penetapan(request.model_copy(update=changes), "operator")
        assert invalid.value.status_code == 422
    assert db.get(TransactionControl, "KOHIRID").lastnum == 80740
    assert not db.scalars(select(TransPenetapan)).all()


def test_letter_prevents_skp_deletion_and_early_fine_is_rejected(legacy_assessment):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    header = db.get(TransDataKohir, assessment.idkohir)
    repo = KetetapanRepositoryImpl(db)
    with pytest.raises(HTTPException) as invalid:
        repo.update_denda(assessment.idpenetapan, Decimal(100), request.tglpenetapan - timedelta(days=1))
    assert invalid.value.status_code == 422
    history = db.scalar(select(MasterHistory))
    db.add(TransPenagihan(idwp=1, idhistory=history.idhistory, nourut=1, masaawal=header.masaawal,
                          masaakhir=header.masaakhir, tglteguran=datetime.now(), dateupd=datetime.now()))
    db.commit()
    with pytest.raises(HTTPException) as linked:
        repo.delete_ketetapan(assessment.idpenetapan, "operator")
    assert linked.value.status_code == 409 and "surat" in linked.value.detail
    assert db.get(TransPenetapan, assessment.idpenetapan) is not None


def test_duplicate_period_blocks_posting(legacy_assessment):
    db, usecase, request = legacy_assessment
    assessment = usecase.process_and_save_penetapan(request, "operator")
    header = db.get(TransDataKohir, assessment.idkohir)
    header.validjr = header.validpol = "1"
    old = db.get(TransDataKohir, 26080744)
    old.masaawal, old.masaakhir = header.masaawal, header.masaakhir
    db.commit()
    with pytest.raises(HTTPException) as duplicate:
        PembayaranRepositoryImpl(db).process_pembayaran(ProcessPembayaranRequest(
            idkohir=header.idkohir, idpenetapan=assessment.idpenetapan, tglbayar=request.tglpenetapan,
            jmlbayar=1866898), "operator")
    assert duplicate.value.status_code == 409 and "ganda" in duplicate.value.detail
    assert not db.scalars(select(TransPembayaran)).all()
