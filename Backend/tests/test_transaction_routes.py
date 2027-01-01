from datetime import date
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError

from app.interfaces.api import penagihan, pengajuan
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.hitung_tarif import get_db


@pytest.fixture
def routes():
    app = FastAPI()
    db = MagicMock()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_appuser] = lambda: SimpleNamespace(
        idupt=1, kdgroup="adminupt", userid="tester"
    )
    app.include_router(penagihan.router)
    app.include_router(pengajuan.router)
    with TestClient(app) as client:
        yield client, db


def test_letter_create_and_missing_assessment(routes):
    client, db = routes
    db.execute.return_value.mappings.side_effect = [
        [], [{"nonaktif": False, "unpaid": True, "penetapan": date(2020, 1, 1)}],
        [{"idsurat": 7}], [], [],
    ]
    path = penagihan.router.prefix + "/1/surat"
    result = client.post(path, json={"nomor": "A", "tanggal": "2021-01-01", "jenis": "P", "nourut": 1})
    assert result.status_code == 200
    assert result.json() == {"idsurat": 7}
    missing = client.delete(path + "/7")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Data penagihan tidak ditemukan."}
    db.commit.assert_called_once()


def test_pengajuan_error_responses(routes):
    client, db = routes
    path = pengajuan.router.prefix + "/kendaraan"
    db.execute.return_value.first.return_value = None
    denied = client.get(path, params={"field": "nopol"})
    assert denied.status_code == 403
    assert denied.json() == {"detail": "Wilayah UPT pengguna belum ditetapkan."}

    db.execute.return_value.first.return_value = (1, "Kota")
    invalid = client.get(path, params={"field": "nopol"})
    assert invalid.status_code == 422
    assert invalid.json() == {"detail": "Lengkapi kriteria pencarian."}

    db.execute.return_value.mappings.return_value.first.return_value = None
    conflict = client.post(path + "/5", json={"nopol": "DG1234AB"})
    assert conflict.status_code == 409
    assert conflict.json() == {"detail": "Kendaraan tidak memenuhi syarat atau sudah diajukan."}
    db.commit.assert_not_called()


def test_duplicate_letter_rolls_back(routes):
    client, db = routes
    db.execute.return_value.mappings.side_effect = [
        [], [{"nonaktif": False, "unpaid": True, "penetapan": date(2020, 1, 1)}],
    ]
    duplicate = Exception("duplicate")
    duplicate.diag = SimpleNamespace(constraint_name="uq_teguran_nomor")
    db.execute.side_effect = [db.execute.return_value, db.execute.return_value,
                              IntegrityError("INSERT", {}, duplicate)]
    result = client.post(penagihan.router.prefix + "/1/surat", json={
        "nomor": "A", "tanggal": "2021-01-01", "jenis": "P", "nourut": 1,
    })
    assert result.status_code == 409
    assert result.json() == {"detail": "Nomor surat sudah digunakan."}
    db.rollback.assert_called_once()
    db.commit.assert_not_called()


@pytest.mark.parametrize("params,limit,offset", [
    ({}, 20, 0),
    ({"page": 2}, 20, 20),
    ({"page": 3, "limit": 10}, 10, 20),
    ({"limit": 200}, 200, 0),
])
def test_penagihan_pagination(routes, params, limit, offset):
    client, db = routes
    db.execute.return_value.mappings.return_value = [{"idkohir": 1, "total": 42}]
    result = client.get(penagihan.router.prefix + "/", params=params)
    assert result.status_code == 200
    assert result.json()["total"] == 42
    statement, bindings = db.execute.call_args.args
    assert "LIMIT :limit OFFSET :offset" in str(statement)
    assert bindings["limit"] == limit
    assert bindings["offset"] == offset


@pytest.mark.parametrize("params", [{"page": 0}, {"limit": 0}, {"limit": 201}])
def test_penagihan_invalid_pagination(routes, params):
    client, db = routes
    assert client.get(penagihan.router.prefix + "/", params=params).status_code == 422
    db.execute.assert_not_called()


def test_penagihan_empty_page_keeps_filtered_total(routes):
    client, db = routes
    db.execute.return_value.mappings.side_effect = [[], [{"total": 3}]]
    result = client.get(penagihan.router.prefix + "/", params={"page": 2, "limit": 5, "value": "DG 1"})
    assert result.json()["items"] == []
    assert result.json()["total"] == 3
    statement, bindings = db.execute.call_args.args
    assert "strpos" in str(statement)
    assert bindings["value"] == "DG1"
