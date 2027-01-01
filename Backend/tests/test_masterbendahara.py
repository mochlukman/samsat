import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateTable

from app.infrastructure.orm.models import MasterBank, MasterBendahara, MasterPegawai, MasterUpt
from app.infrastructure.repositories.masterbendahara_repository_impl import MasterBendaharaRepositoryImpl
from app.interfaces.api.masterbendahara import create_masterbendahara, update_masterbendahara
from app.schemas.masterbendahara_schema import MasterBendaharaCreate, MasterBendaharaUpdate
from app.usecases.masterbendahara_usecase import MasterBendaharaUseCase


@pytest.fixture
def uc():
    engine = create_engine("sqlite://")
    with engine.begin() as conn:
        for model in (MasterBank, MasterUpt, MasterPegawai, MasterBendahara):
            ddl = str(CreateTable(model.__table__).compile(engine))
            # SQLite requires INTEGER for generated primary keys.
            conn.exec_driver_sql(ddl.replace("BIGINT", "INTEGER"))
    with Session(engine) as db:
        for i in (10, 20, 30):
            db.add(MasterUpt(idupt=i, kdupt=str(i), nmupt="Unit", upt_type="U",
                             koordinator=10 if i == 20 else None, status="0" if i == 20 else "1"))
        for i, unit in enumerate((10, 10, 20, 30, 10), 1):
            db.add(MasterPegawai(idpegawai=i, idupt=unit, nip=str(i), nama="Test",
                                 status="0" if i == 5 else "1"))
        db.add(MasterBank(idbank=1, kodebank="A", namabank="A", status="1"))
        db.add(MasterBank(idbank=2, kodebank="B", namabank="B", status="0"))
        db.commit()
        yield MasterBendaharaUseCase(MasterBendaharaRepositoryImpl(db, 10))


def create(uc, employee, bank=1):
    return create_masterbendahara(MasterBendaharaCreate(
        idpegawai=employee, idbank=bank, norek="001", namarek="Test", status="1",
        jnsbend="2", ket="keep",
    ), uc)


def update(uc, record, **fields):
    return update_masterbendahara(record.idbend, MasterBendaharaUpdate(**fields), uc)


def test_coordinator_assignment_omission_and_clear(uc):
    first, second = create(uc, 1), create(uc, 2)
    assert update(uc, second, koordinator=first.idbend).koordinator == first.idbend
    assert update(uc, second, status="0").koordinator == first.idbend
    result = update(uc, second, koordinator=None)
    assert result.koordinator is None
    assert (result.jnsbend, result.ket, result.norek) == ("2", "keep", "001")


@pytest.mark.parametrize("employee,bank", [(1, 1), (3, 1), (4, 1), (5, 1), (2, 2)])
def test_ineligible_registration(uc, employee, bank):
    create(uc, 1)
    with pytest.raises(HTTPException) as error:
        create(uc, employee, bank)
    assert error.value.status_code == 422


@pytest.mark.parametrize("fields", [{"idpegawai": 2}, {"koordinator": 10}, {"idbank": 2}])
def test_invalid_edit(uc, fields):
    record = create(uc, 1)
    with pytest.raises(HTTPException) as error:
        update(uc, record, **fields)
    assert error.value.status_code == 422


def test_lookup_scopes_candidates_and_assigned_employees(uc):
    from types import SimpleNamespace
    from app.interfaces.api.masterbendahara import employee_lookup

    db = uc.repository.db
    create(uc, 1)
    db.add_all([
        MasterBendahara(idbend=i, idpegawai=i, idbank=1, norek="", namarek="",
                        jnsbend="1", status="1") for i in (3, 4)
    ])
    db.commit()
    local = employee_lookup(db, SimpleNamespace(kdgroup="adminupt", idupt=10))
    assert not local.can_edit
    assert {p.idpegawai for p in local.employees} == {1, 3}
    admin = employee_lookup(db, SimpleNamespace(kdgroup="administrator"))
    assert admin.can_edit
    assert {p.idpegawai for p in admin.employees} == {1, 2, 3, 4, 5}
