from datetime import date, timedelta
from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.access_policy import permits
from app.core.vehicle_policy import vehicle_menu, validate_vehicle
from app.infrastructure.orm.models import AppGroupUser, AppOtor, AppUser
from app.infrastructure.repositories.masterhistory_repository_impl import history_scope
from app.core.exceptions import AccessDeniedError
from app.core.database import Base
from unittest.mock import patch


@pytest.mark.parametrize("method,path,granted", [
    ("POST", "masterwp", {"administrator", "adminupt", "pendaftaran"}),
    ("PATCH", "masterwp/1", {"administrator", "adminupt", "pendaftaran"}),
    ("DELETE", "masterwp/1", {"administrator", "adminupt", "pendaftaran"}),
    ("PATCH", "masterwp/hapus/1", set()),
    ("GET", "masterwp/blokir", {"polisi", "adminpol", "adminupt", "penagihan"}),
    ("GET", "masterwp/blokir/1", {"polisi", "adminpol", "adminupt", "penagihan"}),
    ("PATCH", "masterwp/blokir/1", {"polisi", "adminpol", "adminupt"}),
    ("POST", "masterwp/perubahan-nopol/1", {"polisi", "adminpol"}),
    ("POST", "masterwp/migrasi", set()),
    ("PATCH", "masterwp/pengesahan/1", set()),
    ("PATCH", "masterwp/stnk/1", set()),
    ("GET", "masterhistory/data/page", {"administrator", "adminpol", "bapenda"}),
])
def test_vehicle_capabilities(method, path, granted):
    for role in ("dealer", "polisi", "adminpol", "adminupt", "pendaftaran", "penagihan",
                 "penetapan", "penerimaan", "adminjr", "jr", "hittarif", "bapenda", "administrator"):
        assert permits(role, method, "/api/v1/" + path + "/") == (role in granted)
    assert vehicle_menu(method, "/api/v1/" + path + "/")


def test_dealer_can_only_read_master_vehicle_list_and_detail():
    path = "/api/v1/masterwp/"
    assert permits("dealer", "GET", path)
    assert "03.01." in vehicle_menu("GET", path)
    assert permits("dealer", "GET", path + "1/")
    for role in ("dealer", "bapenda"):
        for method in ("PATCH", "PUT", "DELETE"):
            assert not permits(role, method, path + "1/")
    for suffix in ("1/edit", "mutasimasuk", "mutasikeluar", "blokir"):
        assert not permits("dealer", "GET", path + suffix)


def test_menu_and_crud_are_independent(monkeypatch):
    import importlib
    with patch.object(Base.metadata, "create_all"), patch("app.infrastructure.orm.table_registry.create_tables"):
        from app.main import _get_group_permission
    engine = create_engine("sqlite://")
    for table in (AppGroupUser, AppUser, AppOtor):
        table.__table__.create(engine)
    sessions = sessionmaker(engine)
    monkeypatch.setattr(importlib.import_module("app.main"), "SessionLocal", sessions)
    with sessions.begin() as db:
        db.add(AppUser(userid="a", kdgroup="adminpol", kdtahap="1"))
        db.add(AppGroupUser(kdgroup="adminpol", nmgroup="POL1", stview="Y", stupdate="Y", stinsert="N"))
        db.add(AppOtor(kdgroup="adminpol", roleid="03.07."))
    assert _get_group_permission("a", "stview", vehicle_menu("GET", "masterwp/1"))[-1] == "Y"
    assert _get_group_permission("a", "stupdate", "03.07.")[-1] == "Y"
    assert _get_group_permission("a", "stinsert", "03.07.")[-1] == "N"
    for path in ("masterwp/blokir", "masterwp/blokir/1"):
        assert vehicle_menu("GET", path) == "03.03."
        assert _get_group_permission("a", "stview", vehicle_menu("GET", path))[-1] == "N"
    assert _get_group_permission("a", "stupdate", "03.03.")[-1] == "N"


def test_history_scope():
    for role in ("adminupt", "adminpol"):
        with pytest.raises(AccessDeniedError):
            history_scope(SimpleNamespace(kdgroup=role, idkabkota=None))
        assert history_scope(SimpleNamespace(kdgroup=role, idkabkota=3)) == (3, role == "adminupt")
    assert history_scope(SimpleNamespace(kdgroup="bapenda")) is None


def test_invalid_registration_fields():
    for change in ({"namabadan": " . "}, {"nikpemilik": None}, {"nikpemilik": "1"*15},
                   {"tgldaftar": date.today() + timedelta(days=1)}, {"kendke": 0},
                   {"tglstnk": date.today(), "sdstnk": date.today() - timedelta(days=1)}):
        with pytest.raises(HTTPException):
            validate_vehicle(change, full=False)


@pytest.mark.parametrize("role", ["bapenda", "dealer", "administrator", "adminupt", "adminpol"])
@pytest.mark.parametrize("local", [True, False])
def test_master_list_region(role, local):
    from app.interfaces.api.masterwp import get_masterwps
    from unittest.mock import Mock

    request = SimpleNamespace(scope={"route": SimpleNamespace(name="get_masterwps")}, query_params={})
    user = SimpleNamespace(kdgroup=role, idkabkota=3)
    uc = Mock()
    assert permits(role, "GET", "/api/v1/masterwp/")
    get_masterwps(request, objekbadanno="DG 1234", is_local=local, app_user=user, uc=uc)
    filters = uc.get_all.call_args.kwargs["filters"]
    assert filters["objekbadanno"] == "DG1234"
    assert filters.get("idkabkokta") == (3 if local or role in {"adminupt", "adminpol"} else None)
    uc.count_with_filters.assert_called_once_with(filters=filters)


@pytest.mark.parametrize("role", ["administrator", "bapenda", "dealer"])
def test_master_without_assigned_region(role):
    from app.interfaces.api.masterwp import get_masterwps
    from unittest.mock import Mock

    request = SimpleNamespace(scope={"route": SimpleNamespace(name="get_masterwps")}, query_params={})
    user = SimpleNamespace(kdgroup=role, idkabkota=None)
    uc = Mock()
    get_masterwps(request, objekbadanno=None, app_user=user, uc=uc)
    assert uc.get_all.call_args.kwargs["filters"].get("idkabkokta") is None
    with pytest.raises(AccessDeniedError):
        get_masterwps(request, objekbadanno=None, is_local=True, app_user=user, uc=uc)


@pytest.mark.parametrize("role", ["administrator", "bapenda", "dealer", "adminupt", "adminpol"])
def test_master_detail_across_regions(role):
    from app.interfaces.api.masterwp import get_masterwp

    request = SimpleNamespace(scope={"route": SimpleNamespace(name="get_masterwp")})
    user = SimpleNamespace(kdgroup=role, idkabkota=3)
    vehicle = SimpleNamespace(idkabkokta=4, status="1", insidentil="N")
    uc = SimpleNamespace(get_by_id=lambda _: vehicle)
    assert permits(role, "GET", "/api/v1/masterwp/1")
    if role in {"administrator", "bapenda", "dealer"}:
        assert get_masterwp(request, 1, uc, user) is vehicle
    else:
        with pytest.raises(HTTPException) as exc:
            get_masterwp(request, 1, uc, user)
        assert exc.value.status_code == 404


@pytest.mark.parametrize("status,insidentil", [("0", "N"), ("1", "Y")])
def test_dealer_detail_excludes_archived_vehicles(status, insidentil):
    from app.interfaces.api.masterwp import get_masterwp

    request = SimpleNamespace(scope={"route": SimpleNamespace(name="get_masterwp")})
    user = SimpleNamespace(kdgroup="dealer", idkabkota=None)
    vehicle = SimpleNamespace(idkabkokta=4, status=status, insidentil=insidentil)
    with pytest.raises(HTTPException) as exc:
        get_masterwp(request, 1, SimpleNamespace(get_by_id=lambda _: vehicle), user)
    assert exc.value.status_code == 404
