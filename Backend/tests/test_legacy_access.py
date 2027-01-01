from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, select, text
from sqlalchemy.orm import Session

from app.core.menu_policy import form_menu
from app.infrastructure.orm.models import (
    AppOtor, MasterBendahara, MasterKecamatan, MasterKelurahan, MasterPegawai,
    MasterRt, MasterRw, MasterUpt, MasterWp, MasterWpData,
)
from app.infrastructure.repositories.ketetapan_repository_impl import KetetapanRepositoryImpl
from app.infrastructure.repositories.masterbendahara_repository_impl import MasterBendaharaRepositoryImpl
from app.infrastructure.repositories.masterrt_repository_impl import MasterRtRepositoryImpl
from app.infrastructure.repositories.masterrw_repository_impl import MasterRwRepositoryImpl
from app.interfaces.api.pendataan import check_vehicle_access
from app.interfaces.api.regional_access import report_upt
from app.interfaces.api.rptsetoranbpp import get_setoranbpp_report


@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    for model in (AppOtor, MasterKecamatan, MasterKelurahan, MasterRt, MasterRw,
                  MasterPegawai, MasterBendahara, MasterUpt, MasterWpData):
        model.__table__.create(engine)
    with Session(engine) as session:
        for i in (1, 2, 3):
            session.add_all([
                MasterKecamatan(idkecamatan=100+i, idkabkota=i, kdkecamatan=f"0{i}01",
                                nmkecamatan="K", alamat="", telepon="", status="1"),
                MasterKelurahan(idkelurahan=i, idkecamatan=100+i, nmkelurahan="L",
                                alamat="", telepon="", status="1"),
                MasterRw(idrw=i, idkelurahan=i, alamat="", status="1"),
                MasterRt(idrt=i, idrw=i, status="1"),
                MasterUpt(idupt=i, koordinator=1 if i == 2 else None, kdupt=str(i),
                          nmupt="U", upt_type="U"),
                MasterPegawai(idpegawai=i, idupt=i, nip=str(i), nama="P", status="1"),
                MasterBendahara(idbend=i, idpegawai=i, idbank=1, norek="0", namarek="B",
                                jnsbend="1", status="1"),
                MasterWpData(idwpdata=i+10, idwp=i, idjnsd=1),
            ])
        session.execute(text("CREATE TABLE masterwp (idwp int, idkecamatan int, objekbadanno text)"))
        session.execute(text("INSERT INTO masterwp VALUES (1,101,'A'),(2,102,'B'),(3,102,'3'),(4,101,'4')"))
        session.execute(text("CREATE TABLE masterhistory (idhistory int, idwp int, idkecamatan int, dateupdhist date)"))
        session.execute(text("INSERT INTO masterhistory VALUES (1,3,1,NULL),(2,4,101,NULL),(3,4,102,NULL)"))
        session.flush()
        yield session


def test_pendataan_checks_grant_and_actual_location(db):
    user = SimpleNamespace(kdgroup="pendaftaran", idkabkota=1)
    check_vehicle_access(db, user, 1)
    for params in (dict(outside=True), dict(idwp=2), dict(objekbadanid=12)):
        with pytest.raises(HTTPException) as exc:
            check_vehicle_access(db, user, **params)
        assert exc.value.status_code == 403
    db.add(AppOtor(kdgroup=user.kdgroup, roleid="04.02."))
    check_vehicle_access(db, user, 2, outside=True)


def test_ketetapan_intersects_requested_area_and_latest_history(db):
    repo = KetetapanRepositoryImpl(db, 1)
    def visible(code):
        return set(db.scalars(select(MasterWp.idwp).where(repo._region_filter(code))))
    assert visible(None) == visible("01") == {1, 3}
    assert visible("02") == set()
    assert set(db.scalars(select(MasterWp.idwp).where(
        KetetapanRepositoryImpl(db)._region_filter(None)))) == {1, 2, 3, 4}


def test_neighbourhood_scope_before_pagination(db):
    for repo in (MasterRtRepositoryImpl(db, 1), MasterRwRepositoryImpl(db, 1)):
        assert repo.get_paginated()[0] == 1
        assert repo.get_by_id(2) is None
        assert len(repo.get_all()) == 1
    assert not MasterRwRepositoryImpl(db, 1).get_all_by_idkelurahan(2)
    assert not MasterRtRepositoryImpl(db, 1).get_paginated(idrw=2)[1]


def test_bendahara_coordinator_and_bpp(db):
    repo = MasterBendaharaRepositoryImpl(db, 1)
    assert [item.idbend for item in repo.get_all()] == [1, 2]
    assert repo.get_by_id(3) is None
    assert not repo.get_with_pegawai_by_idupt(3)
    assert MasterBendaharaRepositoryImpl(db, 1, own_only=True).get_paginated()[0] == 1
    for selection in (None, 2, 3):
        with pytest.raises(HTTPException) as exc:
            get_setoranbpp_report(db=db, user=SimpleNamespace(kdgroup="adminupt", idupt=1), idbend=selection)
        assert exc.value.status_code == 403


def test_report_scope():
    user = SimpleNamespace(kdgroup="adminupt", idupt=2)
    assert report_upt(user, "") == report_upt(user, "2") == "2"
    for selection in ("1", " ", "all"):
        with pytest.raises(HTTPException):
            report_upt(user, selection)
    for role in ("administrator", "bapenda"):
        assert report_upt(SimpleNamespace(kdgroup=role), "") == ""


@pytest.mark.parametrize("path, role", [
    ("pendataan/search-nopol", "04.01."), ("penetapan", "04.02."),
    ("ketetapan/1/detail", "04.03."), ("pembayaran/1/validasi-jr", "04.04."),
    ("report/daftarskp/db", "09.03."), ("report/mutasimasuk", "09.01.04."),
    ("report/setoranbpp", "05.03."), ("report/realisasipendapatanwilayah", "05.04."),
    ("report/rekappenerimaan/wjb-pajak", "09.02."),
    ("report/rekappenerimaan/tgk", "09.05."),
    ("report/rekappenerimaan/hari", ("04.09.", "05.02.")),
    ("report/dashboard/upt", None),
])
def test_legacy_menu(path, role):
    assert form_menu("/api/v1/" + path) == role
