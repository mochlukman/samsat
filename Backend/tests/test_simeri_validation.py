from types import SimpleNamespace
from unittest.mock import MagicMock, Mock

import pytest
from fastapi import HTTPException

from app.usecases.simeri_usecase import SimeriUseCase


def make_usecase(response):
    client = MagicMock()
    repositories = [MagicMock() for _ in range(9)]
    masterwp_repository = MagicMock()
    usecase = SimeriUseCase(
        client,
        *repositories,
        masterwp_repository=masterwp_repository,
    )
    usecase.fetch = Mock(return_value=response)
    usecase.map_to_masterwp = Mock(return_value={"status_code": 200, "data": {"objekbadanno": "B 1234 CD"}})
    return usecase, repositories, masterwp_repository


def test_validate_data_uses_masterwp_when_simeri_has_no_record():
    response = {
        "status_code": 200,
        "data": {"STATUS": "0", "DESKRIPSI": "DATA TIDAK DITEMUKAN DALAM DATABASE"},
    }
    usecase, repositories, masterwp_repository = make_usecase(response)
    masterwp_repository.get_all.return_value = [
        SimpleNamespace(
            idjnsd=5,
            kdplat="H",
            tgldaftar="2020-01-01",
            tahunbuat=2019,
            tglsah="2020-01-02",
            merk="Honda",
            tipe="Beat",
            cylinder=110,
            norangka="FRAME",
            nomesin="ENGINE",
            kendke=2,
            bbm="Bensin",
            jnskendid="01",
        )
    ]
    repositories[4].get_by_id.return_value = SimpleNamespace(jnskend="Sepeda Motor")

    result = usecase.validate_data("B 1234 CD", "D 5678 EF", 7)

    assert result["message"] == "Tidak ditemukan data nopol B 1234 CD di SIM BPKB"
    assert result["data"] == {
        "idjnsd": 5,
        "kdplat": "H",
        "nopollama": "B 1234 CD",
        "tgldaftar": "2020-01-01",
        "tahunbuat": 2019,
        "tglsah": "2020-01-02",
        "merk": "Honda",
        "tipe": "Beat",
        "cylinder": 110,
        "norangka": "FRAME",
        "nomesin": "ENGINE",
        "kendke": 2,
        "bbm": "Bensin",
        "jnskendid": "01",
        "jnskend": "Sepeda Motor",
    }


def test_validate_data_returns_mapped_data_for_same_region_and_old_plate():
    response = {
        "status_code": 200,
        "data": {
            "STATUS": "1",
            "KodeWilayah": "W1",
            "NopolALama": "D",
            "NopolBLama": "5678",
            "NopolCLama": "EF",
        },
    }
    usecase, repositories, _ = make_usecase(response)
    repositories[3].get_by_bpkbid.return_value = SimpleNamespace(idkabkota=7)

    result = usecase.validate_data("B 1234 CD", "D5678EF", 7)

    assert result == {"status_code": 200, "data": {"objekbadanno": "B 1234 CD"}}


def test_validate_data_rejects_different_region():
    response = {
        "data": {
            "STATUS": "1",
            "KodeWilayah": "W2",
            "NopolALama": "D",
            "NopolBLama": "5678",
            "NopolCLama": "EF",
        }
    }
    usecase, repositories, _ = make_usecase(response)
    repositories[3].get_by_bpkbid.return_value = SimpleNamespace(idkabkota=8)

    with pytest.raises(HTTPException) as exc_info:
        usecase.validate_data("B 1234 CD", "D5678EF", 7)

    assert exc_info.value.status_code == 403
    assert exc_info.value.detail == "Anda tidak memiliki Hak Akses entri data Nopol ini"


def test_validate_data_adds_message_when_old_plate_differs():
    response = {
        "status_code": 200,
        "data": {
            "STATUS": "1",
            "KodeWilayah": "W1",
            "NopolALama": "D",
            "NopolBLama": "5678",
            "NopolCLama": "EF",
        },
    }
    usecase, repositories, _ = make_usecase(response)
    repositories[3].get_by_bpkbid.return_value = SimpleNamespace(idkabkota=7)

    result = usecase.validate_data("B 1234 CD", "D 9999 EF", 7)

    assert result["message"] == (
        'Nopol B 1234 CD tidak terdata di SIM BPKB sebagai nopol baru untuk "D 9999 EF"\n'
        "Pastikan data nopol baru ini VALID"
    )