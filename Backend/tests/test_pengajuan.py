from datetime import date

import pytest
from sqlalchemy import Integer, MetaData, create_engine
from sqlalchemy.orm import Session

from app.core.access_policy import permits
from app.core.exceptions import AccessDeniedError, DatabaseConflictError, NotFoundError
from app.infrastructure.orm.models import (
    AppUser, JnsGuna, JnsKendaraan, JnsTarif, MasterBbm, MasterJnsPendapatan,
    MasterKabKota, MasterKabKotaAll, MasterKecamatan, MasterKelurahan, MasterMerk,
    MasterTarif, MasterUpt, MasterWp, MasterWpData, TransPengajuan,
)
from app.infrastructure.repositories.pendataan_repository_impl import PendataanRepositoryImpl
from app.infrastructure.repositories.pengajuan_repository_impl import PengajuanRepositoryImpl
from app.usecases.pengajuan_usecase import PengajuanUsecase


@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    metadata = MetaData()
    for model in (
        AppUser, JnsGuna, JnsKendaraan, JnsTarif, MasterBbm, MasterJnsPendapatan,
        MasterKabKota, MasterKabKotaAll, MasterKecamatan, MasterKelurahan, MasterMerk,
        MasterTarif, MasterUpt, MasterWp, MasterWpData, TransPengajuan,
    ):
        table = model.__table__.to_metadata(metadata)
        if model is TransPengajuan:
            table.c.idpengajuan.type = Integer()
    metadata.create_all(engine)
    with Session(engine) as session:
        for i in (1, 2, 3):
            session.add_all([
                MasterKabKota(idkabkota=i, idprovinsi=1, nmkabkota=f"Kota {i}", akronim=str(i),
                              ibukota="Kota", status="1", bpkbid="1"),
                MasterUpt(idupt=i, idkabkota=i, kdupt=str(i), nmupt=str(i), upt_type="UPT"),
                AppUser(userid=str(i), idupt=i, kdgroup="adminupt", kdtahap=""),
            ])
        session.add(MasterKecamatan(idkecamatan=11, idkabkota=1, nmkecamatan="A",
                                    alamat="", telepon="", status="1"))
        session.add(MasterWp(idwp=5, objekbadanno="DG1234AB", namabadan="A", idkecamatan=11,
                             insidentil="N", jnskendid="1", idmerk=1, tipe="ABC", kdplat="H",
                             nopollama="", tgldaftar=date(2025, 1, 2), akhirskp=date(2026, 1, 2)))
        for i, code in enumerate(("4.1.1.01", "4.1.1.03", "4.9.9.01", "4.9.9.02"), 1):
            session.add(MasterJnsPendapatan(idjnsd=i, kdrek=code, nmjnspendapatan=code))
            session.add(MasterWpData(idwpdata=i, idwp=5, idjnsd=i))
        session.commit()
        yield session


def test_two_requesting_regions_and_home_queue(db):
    home, first, second = [PengajuanUsecase(PengajuanRepositoryImpl(db, i, str(i))) for i in (1, 2, 3)]
    assert not home.search("nopol", "DG1234AB", None, None)
    assert not first.search("nopol", "DG123", None, None)
    assert first.search("nopol", "dg 1234 ab", None, None)[0]["idwp"] == 5
    assert first.search("daftar", "", date(2025, 1, 3), date(2025, 1, 1))
    assert first.search("akhir", "", None, date(2026, 1, 2))
    with pytest.raises(DatabaseConflictError):
        first.submit(5, "STALE")
    request_id = first.submit(5, "DG1234AB")
    assert not first.search("nopol", "DG1234AB", None, None)
    assert db.get(TransPengajuan, request_id).created_by == "2"
    with pytest.raises(DatabaseConflictError):
        first.submit(5, "DG1234AB")
    second.submit(5, "DG1234AB")
    with pytest.raises(NotFoundError):
        second.cancel(request_id)
    assert not home.outgoing()["items"]
    assert PendataanRepositoryImpl(db).get_pengajuan_pendataan("1").total == 2
    first.cancel(request_id)
    assert not first.outgoing()["items"]
    assert len(second.outgoing()["items"]) == 1
    assert PendataanRepositoryImpl(db).get_pengajuan_pendataan("1").total == 1


def test_recheck_accounts_on_save(db):
    repo = PengajuanUsecase(PengajuanRepositoryImpl(db, 2, "2"))
    assert repo.review(5)["nopol"] == "DG1234AB"
    db.delete(db.get(MasterWpData, 4))
    db.commit()
    with pytest.raises(DatabaseConflictError) as error:
        repo.submit(5, "DG1234AB")
    assert "SWDKLLJ" in error.value.message
    assert not repo.outgoing()["items"]


@pytest.mark.parametrize("field,value", [("insidentil", "Y"), ("tipe", " "), ("idmerk", None), ("jnskendid", "")])
def test_ineligible_vehicle(db, field, value):
    setattr(db.get(MasterWp, 5), field, value)
    db.commit()
    repo = PengajuanUsecase(PengajuanRepositoryImpl(db, 2, "2"))
    assert not repo.search("nopol", "DG1234AB", None, None)
    with pytest.raises(DatabaseConflictError):
        repo.submit(5, "DG1234AB")


def test_permissions_and_missing_upt(db):
    assert permits("pendaftaran", "POST", "/api/v1/pengajuan/kendaraan/5")
    assert not permits("dealer", "POST", "/api/v1/pengajuan/kendaraan/5")
    with pytest.raises(AccessDeniedError):
        PengajuanRepositoryImpl(db, 999, "unknown")
