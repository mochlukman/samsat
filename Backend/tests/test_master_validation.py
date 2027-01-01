from datetime import date, timedelta
from decimal import Decimal
from types import SimpleNamespace

import pytest
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.exceptions import DatabaseConflictError, UnprocessableEntityError
from app.infrastructure.orm import models as m
from app.infrastructure.repositories.masterkabkota_repository_impl import MasterKabKotaRepositoryImpl
from app.infrastructure.repositories.masterkecamatan_repository_impl import MasterKecamatanRepositoryImpl
from app.infrastructure.repositories.masterkelurahan_repository_impl import MasterKelurahanRepositoryImpl
from app.infrastructure.repositories.masterkiosk_repository_impl import MasterKioskRepositoryImpl
from app.infrastructure.repositories.masterrekd_repository_impl import MasterRekdRepositoryImpl
from app.infrastructure.repositories.mastertarif_repository_impl import MasterTarifRepositoryImpl
from app.infrastructure.repositories.masterupt_repository_impl import MasterUptRepositoryImpl
from app.schemas.appgroupuser_schema import AppGroupUserCreate
from app.schemas.jnskendaraan_schema import JnsKendaraanCreate
from app.schemas.jnsmodel_schema import JnsModelCreate
from app.schemas.masterab_schema import MasterAbCreate, MasterAbUpdate
from app.schemas.masterbank_schema import MasterBankCreate
from app.schemas.masterkiosk_schema import MasterKioskCreate
from app.schemas.masterlibur_schema import MasterLiburUpdate
from app.schemas.masterpegawai_schema import MasterPegawaiUpdate
from app.schemas.mastertarif_schema import MasterTarifCreate
from app.schemas.masterteks_schema import MasterTeksUpdate
from app.schemas.targetpendapatan_schema import TargetPendapatanCreate


@pytest.mark.parametrize("model, fields", [
    (MasterPegawaiUpdate, dict(nip="1" * 17)),
    (MasterPegawaiUpdate, dict(nip="1" * 17 + "A")),
    (MasterBankCreate, dict(kodebank="001", namabank="Bank", cabangbank=" ")),
    (MasterKioskCreate, dict(kodekiosk="1.2.", datakiosk="x", level="2", status="1")),
    (MasterTeksUpdate, dict(datateks="x" * 201)),
    (MasterLiburUpdate, dict(tanggal="2026-12-26")),
    (MasterLiburUpdate, dict(tanggal="2026-12-27")),
    (JnsKendaraanCreate, dict(jnskendid="A01", katid="B", jnskend="Bus")),
    (JnsModelCreate, dict(modelid="A01", katid="A", kdranmor="B", model="Bus")),
    (TargetPendapatanCreate, dict(idjnsd=1, tahun=2025)),
    (MasterAbUpdate, dict(kendke=0)),
    (MasterAbUpdate, dict(tglfaktur="2025-01-02", tgldaftar="2025-01-01")),
    (MasterAbUpdate, dict(norangka=" ")),
])
def test_invalid_input(model, fields):
    with pytest.raises(ValidationError):
        model(**fields)


def test_valid_boundaries():
    MasterTeksUpdate(datateks="x" * 200)
    MasterLiburUpdate(tanggal="2026-12-25")
    MasterPegawaiUpdate(nip="0" * 18)
    MasterKioskCreate(kodekiosk="1.02.03.", datakiosk="x", level="3", status="1")
    JnsModelCreate(modelid="A01", katid="A", kdranmor="A", model="Bus")
    AppGroupUserCreate(kdgroup="Administrator", nmgroup="Admin")
    TargetPendapatanCreate(idjnsd=1, tahun=2025, targetnilai=0)


def test_equipment():
    fields = dict(nomorab="AB1", namabadan="Owner", insidentil="0", kdplat="1",
                  idkecamatan=1, idkelurahan=2, noktp="1"*16)
    MasterAbCreate(**fields)
    for change in (dict(nomorab="-"), dict(noktp="a"*16), dict(idkelurahan=None),
                   dict(tglfaktur=date.today()+timedelta(days=1))):
        with pytest.raises(ValidationError):
            MasterAbCreate(**(fields | change))


def test_tariff_conditions_and_rounding():
    fields = dict(kdjnstarif="101", namatarif="Bus", thnbuat=2020, cylinder=1000,
                  kodebbm="1", golbs="1", golum="1", bobot="1.5", nilaijual=7, nilaitarif=10)
    MasterTarifCreate(**fields)  # 10.5 rounds to even
    MasterTarifCreate(**(fields | dict(nilaijual=9, nilaitarif=14)))
    MasterTarifCreate(kdjnstarif="902", nilaitarif=100)
    for change in (dict(nilaitarif=11), dict(nilaijual=0), dict(thnbuat=date.today().year+1),
                   dict(kodebbm=""), dict(bobot=0), dict(nilaitarif=-1)):
        with pytest.raises(ValidationError):
            MasterTarifCreate(**(fields | change))


@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    for model in (m.MasterKabKota, m.MasterKecamatan, m.MasterKelurahan, m.MasterRw,
                  m.MasterUpt, m.MasterRekd, m.MasterKiosk, m.MasterTarif, m.JnsTarif):
        model.__table__.create(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


def test_parent_and_delete_guards(db):
    db.add_all([
        m.MasterRekd(idrekd=1, kdrek="01", status="0"),
        m.MasterUpt(idupt=1, kdupt="01", nmupt="P", upt_type="H", status="0"),
        m.MasterUpt(idupt=2, kdupt="02", nmupt="C", upt_type="D", idparent=1),
        m.MasterKiosk(idkios=1, kodekiosk="1", datakiosk="P", level="1", status="1"),
        m.MasterKiosk(idkios=2, kodekiosk="1.01.", datakiosk="C", level="2", status="1", idparent=1),
    ])
    db.commit()
    with pytest.raises(DatabaseConflictError):
        MasterRekdRepositoryImpl(db).create(SimpleNamespace(idparent=1, kdrek="02"))
    with pytest.raises(DatabaseConflictError):
        MasterUptRepositoryImpl(db).update(2, SimpleNamespace(nmupt="New"))
    kiosk = MasterKioskRepositoryImpl(db)
    with pytest.raises(DatabaseConflictError):
        kiosk.delete(1)
    assert kiosk.delete(2) and kiosk.delete(1)


def test_areas_in_use(db):
    db.add_all([
        m.MasterKabKota(idkabkota=1, idprovinsi=1, nmkabkota="A", kdkabkota="1.27.01.",
                        akronim="A", ibukota="A", bpkbid="0001", status="1"),
        m.MasterKecamatan(idkecamatan=1, idkabkota=1, nmkecamatan="B", alamat="", telepon="", status="1"),
        m.MasterKelurahan(idkelurahan=1, idkecamatan=1, nmkelurahan="C", alamat="", telepon="", status="1"),
        m.MasterRw(idrw=1, idkelurahan=1, alamat="", status="1"),
    ])
    db.commit()
    for repo in (MasterKabKotaRepositoryImpl, MasterKecamatanRepositoryImpl, MasterKelurahanRepositoryImpl):
        with pytest.raises(DatabaseConflictError):
            repo(db).update(1, SimpleNamespace(status="0"))
    with pytest.raises(UnprocessableEntityError):
        MasterKecamatanRepositoryImpl(db).create(SimpleNamespace(idkabkota=1, kdkecamatan="02.01."))


def test_partial_tariff_update_checks_existing_values_before_commit(db):
    db.add_all([
        m.JnsTarif(kdjnstarif="101", nmjnstarif="PKB", idupt=1, idrekd=4),
        m.MasterTarif(idtarif=1, kdjnstarif="101", namatarif="Bus", thnbuat=2020, cylinder=1000,
                      kodebbm="1", golbs="1", golum="1", bobot=1, nilaijual=100, nilaitarif=100),
    ])
    db.commit()
    repo = MasterTarifRepositoryImpl(db)
    with pytest.raises(UnprocessableEntityError):
        repo.update(1, SimpleNamespace(nilaitarif=Decimal("1")))
    assert repo.get_by_id(1).nilaitarif == 100
    assert repo.update(1, SimpleNamespace(nilaijual=Decimal("105"), nilaitarif=Decimal("105"))).nilaitarif == 105
