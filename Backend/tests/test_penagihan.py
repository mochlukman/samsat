from datetime import date, timedelta
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.core.access_policy import permits
from app.core.exceptions import DatabaseConflictError, UnprocessableEntityError
from app.interfaces.api.penagihan import Surat
from app.usecases.penagihan_usecase import PenagihanUsecase


def test_collection_roles():
    for method in ("GET", "POST", "PUT", "DELETE"):
        assert permits("penagihan", method, "/api/v1/transaksi-penagihan/1/surat")
        assert not permits("polisi", method, "/api/v1/transaksi-penagihan/1/surat")


@pytest.mark.parametrize("field,value", [
    ("nomor", "  "), ("nomor", "x" * 51), ("nourut", 0), ("nourut", 100), ("jenis", "X"),
])
def test_invalid_letter(field, value):
    data = dict(nomor="A", nourut=1, jenis="P", tanggal=date.today())
    data[field] = value
    with pytest.raises(ValidationError):
        Surat(**data)


@pytest.mark.parametrize("kind,days", [("P", -11), ("P", 1), ("T", -6), ("T", 1)])
def test_date_bounds(kind, days):
    today = date.today()
    row = dict(nonaktif=False, unpaid=True, penetapan=today-timedelta(days=10),
               tempo=today-timedelta(days=5))
    letter = Surat(nomor="A", nourut=1, jenis=kind, tanggal=today+timedelta(days=days))
    usecase = PenagihanUsecase(SimpleNamespace(get=lambda key, lock: row), date.today())
    with pytest.raises(UnprocessableEntityError):
        usecase.save(1, None, letter.model_dump(), "tester")


@pytest.mark.parametrize("inactive,unpaid", [(True, True), (False, False)])
def test_read_only(inactive, unpaid):
    row = dict(nonaktif=inactive, unpaid=unpaid)
    usecase = PenagihanUsecase(SimpleNamespace(get=lambda key, lock: row), date.today())
    with pytest.raises(DatabaseConflictError):
        usecase.save(1, 3, None, "tester")


@pytest.mark.parametrize("role,view,process", [
    ("administrator", True, True),
    ("adminupt", True, True),
    ("penagihan", True, True),
    ("bapenda", True, False),
    ("adminpol", False, False),
    ("polisi", False, False),
    ("pendaftaran", False, False),
])
def test_penagihan_policy_and_page_controls(role, view, process):
    from unittest.mock import MagicMock
    from app.interfaces.api.penagihan import detail, listing, router

    for path in ("/", "/123", "/pegawai", "/laporan"):
        assert permits(role, "GET", router.prefix + path) is view
    for method, path in (("POST", "/123/surat"),
                         ("PUT", "/123/surat/1"), ("DELETE", "/123/surat/1")):
        assert permits(role, method, router.prefix + path) is process

    repo = MagicMock()
    group = SimpleNamespace(stinsert="Y", stupdate="Y", stdelete="Y")
    repo.search.return_value = {"items": [], "total": 0}
    user = SimpleNamespace(kdgroup=role)
    assert listing(usecase=PenagihanUsecase(repo, date.today()), user=user)["canPrint"] is view
    controls = detail(123, usecase=PenagihanUsecase(repo, date.today()), group=group, user=user)
    assert controls["canPrint"] is view
    for action in ("create", "edit", "delete"):
        assert controls[action] is process


def test_penagihan_does_not_change_surat_tagihan_permissions():
    assert permits("administrator", "POST", "/api/v1/surat-tagihan/")
    assert not permits("bapenda", "POST", "/api/v1/surat-tagihan/")
