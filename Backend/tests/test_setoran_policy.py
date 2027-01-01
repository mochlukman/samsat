from datetime import date, timedelta
from importlib import import_module
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.core import session_store
from app.core.access_policy import permits
from app.core.database import Base
from app.infrastructure.orm.models import (
    AppGroupUser, AppOtor, AppUser, InfoPemda, MasterBendahara, MasterJnsPendapatan, MasterKabKota,
    MasterPegawai, MasterRekd, MasterUpt, TransSts, TransStsDet, TransStsHistory,
)
from app.interfaces.api import appuser, setoran_pajak

URL = "/api/v1/setoran-pajak"
ROLES = {"adminupt", "penerimaan", "bapenda", "administrator", "dealer", "hittarif",
         "pendaftaran", "penetapan", "penagihan", "polisi", "adminpol", "adminjr", "jr"}
READ = {"adminupt", "penerimaan", "bapenda", "administrator"}
WRITE = READ


@pytest.mark.parametrize("method,suffix,roles", [
    ("GET", "", READ), ("GET", "/1/detail", READ), ("GET", "/pegawai", READ),
    ("GET", "/1/cetak", READ), ("GET", "/1/available-payments", WRITE),
    ("GET", "/bendahara", WRITE), ("POST", "", WRITE), ("PUT", "/1", WRITE),
    ("POST", "/1/detail", WRITE), ("DELETE", "/1", WRITE - {"bapenda"}),
    ("PUT", "/1/detail/2", set()), ("DELETE", "/1/detail/2", set()),
])
def test_role_actions(method, suffix, roles):
    assert {r for r in ROLES if permits(r, method, URL + suffix + "/")} == roles


@pytest.mark.parametrize("table", ["transsts", "transstsdet"])
def test_generic_writes_disabled(table):
    for method in ("POST", "PUT", "PATCH", "DELETE"):
        assert not permits("administrator", method, "/api/v1/" + table + "/1")


@pytest.fixture
def api(monkeypatch):
    with patch.object(Base.metadata, "create_all"), patch("app.infrastructure.orm.table_registry.create_tables"):
        main = import_module("app.main")
    sessions = session_store.SessionLocal
    for module in (main, setoran_pajak, appuser):
        monkeypatch.setattr(module, "SessionLocal", sessions)
    with sessions.begin() as db:
        for model in (AppUser, AppGroupUser, AppOtor, TransSts, MasterPegawai, MasterUpt,
                      MasterBendahara, MasterRekd, MasterJnsPendapatan, MasterKabKota, InfoPemda,
                      TransStsDet, TransStsHistory):
            model.__table__.create(db.get_bind())
        db.execute(text("CREATE VIEW vw_bend AS SELECT 6 AS idupt, 5 AS uptidkoord"))
        for role in READ:
            db.add(AppUser(userid=role, kdgroup=role, idupt=5, kdtahap="1"))
            db.add(AppGroupUser(kdgroup=role, nmgroup=role, stview="Y", stupdate="Y",
                                stinsert="Y", stdelete="Y"))
            db.add(AppOtor(kdgroup=role, roleid="05.01."))
        for unit in (5, 6, 7):
            db.add(MasterUpt(idupt=unit, kdupt=str(unit), nmupt="UPT", upt_type="1"))
            db.add(MasterPegawai(idpegawai=unit, idupt=unit, nip=str(unit), nama="Signer", status="1"))
            db.add(TransSts(idsts=unit, idupt=unit, idbend=1, statbayar="3",
                            nosts=str(unit), tglsts=date.today(), keterangan="Test"))
    with TestClient(main.app, base_url="https://api.test") as client:
        def login(role):
            token = session_store.APPUSER_SESSIONS.create(role, timedelta(minutes=1))
            client.headers["Authorization"] = "Bearer " + token
            return client
        yield login


def test_grant_and_method_required(api):
    client = api("penerimaan")
    assert client.get(URL + "/pegawai").status_code == 200
    with session_store.SessionLocal.begin() as db:
        db.get(AppGroupUser, "penerimaan").stdelete = "N"
    assert client.delete(URL + "/5").status_code == 403
    with session_store.SessionLocal.begin() as db:
        db.get(AppGroupUser, "penerimaan").stdelete = "Y"
        db.get(AppGroupUser, "penerimaan").stupdate = "N"
        db.delete(db.get(AppOtor, ("penerimaan", "05.01.")))
    assert client.delete(URL + "/5").status_code == 403
    assert client.get(URL + "/pegawai").status_code == 403
    with session_store.SessionLocal.begin() as db:
        db.add(AppOtor(kdgroup="penerimaan", roleid="05.01."))
    assert client.put(URL + "/5", json={"keterangan": "X"}).status_code == 403
    assert client.get(URL + "/pegawai").status_code == 200


def test_coordinator_and_print_identity(api):
    client = api("bapenda")
    assert client.get(URL + "/pegawai?idupt=7").status_code == 403
    assert client.get(URL + "/7/cetak").status_code == 404
    assert client.post(URL, json={}).status_code == 422
    assert client.delete(URL + "/6").status_code == 403
    assert client.put(URL + "/6", json={"idupt": 7}).status_code == 403
    assert client.get(URL + "/6/cetak").status_code == 422
    assert client.get(URL + "/6/cetak?user_signature_id=0").status_code == 422
    assert client.get(URL + "/6/cetak?user_signature_id=5").status_code == 404
    response = client.get(URL + "/6/cetak?user_signature_id=6&user_signature_name=X&user_signature_nip=0")
    assert response.status_code == 200
    assert response.json()["data"]["user_signature_name"] == "Signer"
    assert response.json()["data"]["user_signature_nip"] == "6"
    with session_store.SessionLocal.begin() as db:
        db.get(MasterPegawai, 6).status = "0"
    assert client.get(URL + "/6/cetak?user_signature_id=6").status_code == 404
    assert client.get(URL + "/pegawai?idupt=6").json()["data"] == []


@pytest.mark.parametrize("role", sorted(WRITE))
def test_header_and_detail_rules(api, role):
    client = api(role)
    url = URL + "/5"
    assert client.put(url, json={"keterangan": " Valid "}).status_code == 200
    for payload in ({"keterangan": " "}, {"keterangan": "X"*101},
                    {"tglsts": str(date.today() + timedelta(days=1))}):
        assert client.put(url, json=payload).status_code == 422
    assert client.post(url + "/detail", json={"items": []}).status_code == 422
    with session_store.SessionLocal.begin() as db:
        db.add(TransStsHistory(nokohir="ABC", nourut=1, idkohir=1, bendaharaid=1, sts=5, keterangan="Test",
                               tglbayar=date.today()))
    assert client.put(url, json={"tglsts": str(date.today() - timedelta(days=1))}).status_code == 409
    for field, value in (("statbayar", "1"), ("ntpd", "issued"), ("statsts", 1)):
        with session_store.SessionLocal.begin() as db:
            header = db.get(TransSts, 5)
            header.statbayar, header.ntpd, header.statsts = "3", None, 0
            setattr(header, field, value)
        assert client.put(url, json={"keterangan": "X"}).status_code == 409
        assert client.get(url + "/available-payments").status_code == 409
        if field != "statbayar":
            assert client.delete(url).status_code == (403 if role == "bapenda" else 409)
    with session_store.SessionLocal.begin() as db:
        assert db.get(TransSts, 5).keterangan == "Valid"


@pytest.mark.parametrize("role,units", [
    ("administrator", {5, 6, 7}), ("bapenda", {5, 6}),
    ("penerimaan", {5}), ("adminupt", {5}),
])
def test_bendahara_picker_matches_write_scope(api, role, units):
    client = api(role)
    with session_store.SessionLocal.begin() as db:
        for unit in (5, 6, 7):
            db.add(MasterBendahara(idbend=unit, idpegawai=unit, idbank=1, norek=str(unit), namarek="Test",
                                   jnsbend="1", status="1"))
    response = client.get(URL + "/bendahara")
    assert response.status_code == 200, response.text
    assert {item["idupt"] for item in response.json()["data"]} == units
