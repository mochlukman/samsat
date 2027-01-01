from datetime import date
from types import SimpleNamespace

import httpx
import pytest
from fastapi import HTTPException, Response

from app.core.access_policy import permits
from app.core.menu_policy import form_menu
from app.interfaces.api import jasa_raharja as api
from app.services import jasa_raharja as jr

DAY = date(2026, 12, 30)
ROW = dict(skp=99000001, nopol="DG1234AB", kdplat="H", masaawal=DAY,
           masaakhir=date(2027, 12, 29), nopollama="", platjr=1, jnskendid="D01",
           gol="Gol C1 Sepeda Motor", jenis="C1", kode="01", flowjr=1, pokok=35000,
           denda=0, cc=125, norangka="RANGKAUJI1", nomesin="MESINUJI1", tahunbuat=2022,
           nama="ANDI", alamat="JL CONTOH NO 1", merk="HONDA", warna="HITAM",
           bbm="BENSIN", nikpemilik="0"*16, notelppemilik=None, batal=False)
BASE = "/api/v1/report/jasa-raharja"


def test_file_matches_fixed_width_sample():
    file = api.download((DAY, "8201", "820101", [ROW]))
    assert file["filename"] == "Konversi_8201_20261230.csv"
    assert file["content"] == (
        "20261230820101DG1234AB 99000001Y                2026123020261230         "
        "202712291C1 01135000  " + "0      "*10 +
        "125  RANGKAUJI1               MESINUJI1                2022"
        "ANDI                               JL CONTOH NO 1" + " "*51 +
        "HONDA                    820101HITAM               BENSIN  JR0000000000000000    -                   \r"
    )
    assert len(file["content"]) == 426


def test_download_consolidates_but_send_keeps_skp():
    earlier = dict(ROW, skp=99000000, masaawal=date(2025, 12, 30), denda=8000)
    rows = [earlier, ROW]
    merged, = jr.group_payments(rows)
    assert merged["skp"] == ROW["skp"] and merged["masaawal"] == earlier["masaawal"]
    assert (merged["pokok"], merged["denda"]) == (70000, 8000)
    assert len(jr.group_payments(rows, sending=True)) == 2
    assert not jr.group_payments([dict(ROW, batal=True)])
    wire = jr.payload(merged, DAY, "820101", {35000}, "12")
    body = wire.split("|")[3]
    assert len(body) == 425 and body[88:95] == "0      " and body[158:165] == "70000  "
    with pytest.raises(ValueError):
        jr.record(dict(ROW, pokok=10000000), DAY, "820101")


def test_grants_and_scope():
    assert form_menu(BASE+"/download") == "09.07."
    for role in ("jr", "adminjr"):
        assert permits(role, "GET", BASE+"/preview")
        assert permits(role, "POST", BASE+"/kirim")
        assert not permits(role, "POST", BASE+"/download")
    assert not permits("administrator", "GET", BASE+"/preview")
    assert api.scope(Response(), SimpleNamespace(kdgroup="jr", idkabkota=3)) == 3
    assert api.scope(Response(), SimpleNamespace(kdgroup="adminjr")) is None
    with pytest.raises(HTTPException) as exc:
        api.selection(DAY, 2, area=3)
    assert exc.value.status_code == 403
    with pytest.raises(HTTPException) as exc:
        api.history(3, area=3)
    assert exc.value.status_code == 403


def test_send_retries_only_rejected_rows():
    calls = []

    def handler(request):
        calls.append((request.url.path, request.url.params["params"]))
        return httpx.Response(200, json={"data": [{"HASIL": "1|duplicate" if len(calls)==2 else "0|ok"}]})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        result = jr.submit(client, ["https://jr.test/new", "https://jr.test/update"], ["a", "b"])
    assert calls == [("/new", "a"), ("/new", "b"), ("/update", "b")]
    assert result == dict(berhasil=2, gagal=0, ulang=1, terputus=False)


def test_no_retry_on_unknown_delivery():
    def timeout(request):
        raise httpx.ReadTimeout("timeout")

    with httpx.Client(transport=httpx.MockTransport(timeout)) as client:
        result = jr.submit(client, ["https://jr.test/new"], ["a", "b"])
    assert result["terputus"] and result["gagal"] == 2


def test_usecase_checks_treasurer_before_fetching_payments():
    from unittest.mock import create_autospec

    from app.domain.repositories.jasa_raharja_repository import JasaRaharjaRepository
    from app.usecases.jasa_raharja_usecase import JasaRaharjaUseCase

    repo = create_autospec(JasaRaharjaRepository, instance=True)
    repo.get_options.return_value = [
        dict(idkabkota=1, nmkabkota="Halmahera Barat", idbend=7, nama="Bendahara")
    ]
    uc = JasaRaharjaUseCase(repo)
    with pytest.raises(ValueError, match="bendahara"):
        uc.get_payments(DAY, 1, 8)
    repo.get_payments.assert_not_called()
    repo.get_payments.return_value = [ROW]
    assert uc.get_payments(DAY, 1, 7) == [ROW]
    repo.get_payments.assert_called_once_with(DAY, 1, 7)
    repo.get_send_parameters.return_value = ({35000}, "12")
    assert uc.prepare_submission(DAY, "820101", [ROW]) == [
        jr.payload(ROW, DAY, "820101", {35000}, "12")
    ]
