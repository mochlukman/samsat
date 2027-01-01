import asyncio
import importlib
from datetime import date, datetime, timedelta
from io import BytesIO
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from fastapi import HTTPException, UploadFile
from fastapi.testclient import TestClient
from starlette.datastructures import Headers

from app.core.access_policy import RateLimit, permits
from app.core.database import Base
from app.core.exceptions import DatabaseConflictError, UnprocessableEntityError
from app.core.session_store import APPUSER_SESSIONS, COOKIE, DatabaseSessionStore
from app.core.uploads import MAX_DOCUMENT, read_document
from app.infrastructure.repositories.transpenagihan_repository_impl import TransPenagihanRepositoryImpl
from app.interfaces.api import appuser, hitung_tarif, masterwp, simeri
from app.schemas.surat_tagihan_schema import SuratTagihanCreateRequest

ORIGIN = "https://frontend.test"


@pytest.fixture
def client(monkeypatch):
    with patch.object(Base.metadata, "create_all"), patch("app.infrastructure.orm.table_registry.create_tables"):
        main = importlib.import_module("app.main")
    monkeypatch.setattr(main, "_get_group_permission", lambda *_: ("dealer", "1", "", None, "Y"))
    monkeypatch.setattr(main, "_CORS_ALLOWED_ORIGINS", [ORIGIN])
    monkeypatch.setattr(main, "limits", RateLimit())
    monkeypatch.setattr(main.app, "dependency_overrides", {})
    with TestClient(main.app, base_url="https://api.test", headers={"Origin": ORIGIN}) as http:
        yield http


@pytest.mark.parametrize("method,path", [
    ("GET", "masterwp/?objekbadanno=DG1234AB&is_match=true"),
    ("POST", "infopemda/"), ("POST", "infopemda"),
])
def test_requires_session(client, method, path):
    assert client.request(method, "/api/v1/" + path).status_code == 401


def test_web_routes_without_legacy_mobile_apis(client):
    paths = {route.path for route in client.app.routes}
    assert "/api/v1/appuser/login" in paths
    assert "/api/v1/surat-tagihan/" in paths
    assert not any(path.startswith(("/api/v1/sidolabatagi", "/api/v1/penagihan")) for path in paths)


def test_deployment_health_without_session(client):
    response = client.get("/health", follow_redirects=False)
    assert response.status_code == 200
    assert response.json() == {"service": "esamsat-api", "status": "ok"}
    assert response.headers["Cache-Control"] == "no-store"


def test_public_lookup(client):
    uc = MagicMock()
    uc.get_all.return_value = [SimpleNamespace(objekbadanno="DG1234AB", nik="private", namapemilik="private")]
    client.app.dependency_overrides[masterwp.get_usecase] = lambda: uc
    url = "/api/v1/masterwp/public"
    for value in ("%", "_", " ", "x" * 2000):
        assert client.get(url, params={"objekbadanno": value}).status_code == 422
    uc.get_all.assert_not_called()
    with patch.object(masterwp, "public_bill", return_value=None):
        response = client.get(url, params={"objekbadanno": "dg 1234 ab", "is_match": False, "limit": 500})
    assert response.status_code == 200
    assert response.json()["total"] == 1 and "private" not in response.text
    assert response.headers["X-Frame-Options"] == "DENY"
    assert "Strict-Transport-Security" in response.headers
    uc.get_all.assert_called_once_with(filters={"objekbadanno": "DG1234AB", "status": "1", "is_match": True}, page=1, limit=1)


def test_browser_session(client):
    auth = MagicMock()
    token = APPUSER_SESSIONS.create("operator", timedelta(minutes=2))
    auth.login.return_value = (token, SimpleNamespace(userid="operator"))
    client.app.dependency_overrides[appuser.get_auth_usecase] = lambda: auth
    result = client.post("/api/v1/appuser/login", headers={"X-Session-Mode": "cookie"},
                         json={"userid": "operator", "pwd": "example"})
    assert result.status_code == 200
    assert token not in result.text
    assert client.cookies[COOKIE] == token
    assert all(flag in result.headers["set-cookie"] for flag in ("Secure", "HttpOnly", "SameSite=strict"))
    header = {"Authorization": "Bearer " + result.json()["access_token"]}
    assert client.get("/api/v1/appuser/other", headers=header).status_code == 403
    assert client.post("/api/v1/appuser/logout", headers={**header, "Origin": "https://other.test"}).status_code == 401
    assert client.post("/api/v1/appuser/logout", headers=header).status_code == 200
    assert DatabaseSessionStore().get_userid(token) is None
    assert COOKIE not in client.cookies
    assert client.get("/api/v1/appuser/", headers=header).status_code == 401


@pytest.mark.parametrize("params", [{"page": 0}, {"limit": -1}, {"limit": 101}])
def test_pagination(client, params):
    token = APPUSER_SESSIONS.create("operator", timedelta(minutes=1))
    client.app.dependency_overrides[hitung_tarif.get_usecase] = lambda: None
    response = client.get("/api/v1/hitung-tarif/kendaraan", params=params, headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 422


def test_roles_and_revocation():
    for path in ("appuser/", "rptpiutang", "appgroupuser", "pembayaran/process", "pembayaran/1/batal",
                 "dynamic_records", "masterwp", "appotor/by-kdgroup/administrator"):
        for method in ("GET", "POST", "PUT", "DELETE"):
            assert permits("dealer", method, "/api/v1/" + path) == (path == "masterwp" and method == "GET")
    assert permits("dealer", "GET", "/api/v1/appotor/by-kdgroup/dealer")
    assert permits("penerimaan", "POST", "/api/v1/pembayaran/process")
    assert permits("administrator", "POST", "/api/v1/appuser/")
    token = APPUSER_SESSIONS.create("user", timedelta(minutes=1))
    assert DatabaseSessionStore().get_userid(token) == "user"
    APPUSER_SESSIONS.revoke_user("user")
    assert DatabaseSessionStore().get_userid(token) is None


def test_simeri_checks_all_rows():
    uc = MagicMock()
    for data in ([], [{}], [{"KodeWilayah": "1"}, {"KodeWilayah": "2"}]):
        uc.fetch.return_value = {"data": data}
        with pytest.raises(HTTPException) as error:
            simeri.fetch_data("DG 1234 AB", "1", uc)
        assert error.value.status_code == 403
    uc.map_to_masterwp.assert_not_called()


def test_document():
    def read(name, data):
        return asyncio.run(read_document(UploadFile(BytesIO(data), filename=name, headers=Headers({"content-type": "application/pdf"}))))
    for name, data, expected in [("x.php", b"%PDF-1.7\n%%EOF", 415), ("x.pdf", b"text", 415),
                                 ("x.pdf", b"x" * (MAX_DOCUMENT + 1), 413)]:
        with pytest.raises(HTTPException) as error:
            read(name, data)
        assert error.value.status_code == expected


def test_invoice_amount_period_and_duplicate():
    request = SuratTagihanCreateRequest(idwp=1, kdflow="01", yearcount=1, masawal="2025-01-01",
        masaakhir="2026-01-01", tglhitung="2026-01-01", pokokpkb=100, pokokbbn=0, pokokswd=0,
        dendapkb=0, dendabbn=0, dendaswd=0, idpetugas=1, idpenandatanganan=2)
    calculated = SimpleNamespace(masa_pajak=SimpleNamespace(awalskp=request.masawal, akhirskp=request.masaakhir),
        pokok_pkb=100, pokok_bbnkb=0, pokok_swdkllj=0, denda_pkb=0, denda_bbnkb=0, denda_swdkllj=0)
    assert request.verified(calculated).pokokpkb == 100
    for change in ({"pokokpkb": -1}, {"pokokpkb": 1}, {"masaakhir": request.masawal}):
        with pytest.raises(UnprocessableEntityError):
            request.model_copy(update=change).verified(calculated)
    db = MagicMock()
    repo = TransPenagihanRepositoryImpl(db)
    with patch.object(repo, "_get_user_kabkota", return_value=1), patch.object(repo, "has_surat_tagihan", return_value=True):
        with pytest.raises(DatabaseConflictError):
            repo.create_surat_tagihan(request, "operator")
    db.add.assert_not_called()


def test_document_decodes_pdf_and_jpeg():
    from PIL import Image
    from pypdf import PdfWriter

    jpg = BytesIO()
    Image.new("RGB", (2, 2)).save(jpg, "JPEG")
    pdf = BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(width=100, height=100)
    writer.write(pdf)
    for buffer, extension, mime in [(jpg, "jpg", "image/jpeg"), (pdf, "pdf", "application/pdf")]:
        buffer.seek(0)
        upload = UploadFile(buffer, filename=f"file.{extension}", headers=Headers({"content-type": mime}))
        assert asyncio.run(read_document(upload)) == (buffer.getvalue(), extension)


@pytest.mark.parametrize("as_datetime", [False, True])
@pytest.mark.parametrize("days, active", [(-1, False), (0, True), (1, True)])
def test_login_expiry(as_datetime, days, active):
    from app.usecases.appuser_auth_usecase import AppUserAuthUseCase

    expiry = date.today() + timedelta(days=days)
    if as_datetime:
        expiry = datetime.combine(expiry, datetime.min.time())
    repository = MagicMock()
    repository.get_by_id.return_value = SimpleNamespace(
        pwd="stored", status="1", kdtahap=None, masaaktif=expiry
    )
    with patch("app.usecases.appuser_auth_usecase.is_password_hash", return_value=True), patch(
        "app.usecases.appuser_auth_usecase.verify_password", return_value=True
    ):
        result = AppUserAuthUseCase(repository).login("test", "password", timedelta(hours=8))
    assert (result is not None) is active
    assert repository.issue_session.called is active


def test_login_throttle_and_plaintext(client, monkeypatch):
    from app.usecases.appuser_auth_usecase import AppUserAuthUseCase

    monkeypatch.setattr(appuser, "limits", RateLimit())
    repository = MagicMock()
    repository.get_by_id.return_value = SimpleNamespace(pwd="plain")
    uc = AppUserAuthUseCase(repository)
    client.app.dependency_overrides[appuser.get_auth_usecase] = lambda: uc
    with patch("app.usecases.appuser_auth_usecase.verify_password", return_value=False) as verify:
        for _ in range(8):
            assert client.post("/api/v1/appuser/login", json={"userid": "test", "pwd": "plain"}).status_code == 401
        assert verify.call_count == 8
        assert client.post("/api/v1/appuser/login", json={"userid": "test", "pwd": "plain"}).status_code == 429
        repository.get_by_id.return_value = None
        assert uc.login("absent", "plain", timedelta(seconds=1)) is None
        assert verify.call_count == 9


def test_real_login_and_credential_change():
    from app.core import session_store
    from app.core.security import hash_password
    from app.domain.entities.appuser import AppUser as Change
    from app.infrastructure.orm.models import AppUser, MasterKabKota, MasterPegawai, MasterUpt
    from app.infrastructure.repositories.appuser_repository_impl import AppUserRepositoryImpl
    from app.usecases.appuser_auth_usecase import AppUserAuthUseCase

    with session_store.SessionLocal() as db:
        for model in (AppUser, MasterKabKota, MasterPegawai, MasterUpt):
            model.__table__.create(db.get_bind())
        db.add(AppUser(userid="test", kdgroup="dealer", kdtahap="1", pwd=hash_password("test-password")))
        db.commit()
        repo = AppUserRepositoryImpl(db)
        auth = AppUserAuthUseCase(repo)
        token, _ = auth.login("test", "test-password", timedelta(minutes=1))
        assert APPUSER_SESSIONS.require_userid(token) == "test"
        repo.update("test", Change(userid="test", pwd=hash_password("new-password")))
        assert APPUSER_SESSIONS.get_userid(token) is None
        assert auth.login("test", "test-password", timedelta(minutes=1)) is None
        token, _ = auth.login("test", "new-password", timedelta(minutes=1))
        repo.delete("test")
        assert APPUSER_SESSIONS.get_userid(token) is None


def test_tariff_region_filter():
    from app.core import session_store
    from app.infrastructure.orm import models
    from app.infrastructure.repositories.hitung_tarif_repository_impl import HitungTarifRepositoryImpl

    with session_store.SessionLocal() as db:
        for model in (models.MasterWp, models.MasterWpData, models.MasterJnsPendapatan,
                      models.MasterKelurahan, models.MasterKecamatan, models.MasterKabKota, models.MasterKtp):
            model.__table__.create(db.get_bind())
        for region in (1, 2):
            db.add(models.MasterWp(idwp=region, objekbadanno=f"DG{region}X", namabadan="Test",
                                   idkabkokta=region, nopollama="", insidentil="0", kdplat="01", norangka="frame",
                                   nomesin="machine", warna="blue", kendke=1))
        db.commit()
        rows, total = HitungTarifRepositoryImpl(db, 1).get_kendaraan_list()
        assert total == 1
        assert [row["idwp"] for row in rows] == [1]


def test_http_demo_bearer_login_and_logout(client):
    auth = MagicMock()
    token = APPUSER_SESSIONS.create("operator", timedelta(minutes=2))
    auth.login.return_value = (token, SimpleNamespace(userid="operator"))
    client.app.dependency_overrides[appuser.get_auth_usecase] = lambda: auth
    response = client.post("http://api.test/api/v1/appuser/login",
                           json={"userid": "operator", "pwd": "example"})
    assert response.status_code == 200
    assert response.json()["access_token"] == token
    assert "set-cookie" not in response.headers
    assert "strict-transport-security" not in response.headers
    logout = client.post("http://api.test/api/v1/appuser/logout",
                         headers={"Authorization": f"Bearer {token}"})
    assert logout.status_code == 200
    assert APPUSER_SESSIONS.get_userid(token) is None


@pytest.mark.parametrize("module,name,mime,data", [
    ("PIL", "example.jpg", "image/jpeg", b"\xff\xd8\xff\xff\xd9"),
    ("pypdf", "example.pdf", "application/pdf", b"%PDF-1.7\n%%EOF"),
])
def test_missing_parser_never_accepts_upload(monkeypatch, module, name, mime, data):
    import sys

    monkeypatch.setitem(sys.modules, module, None)
    upload = UploadFile(BytesIO(data), filename=name, headers=Headers({"content-type": mime}))
    with pytest.raises(HTTPException) as error:
        asyncio.run(read_document(upload))
    assert error.value.status_code == 503


@pytest.fixture
def regional(client, monkeypatch):
    from app.core import session_store
    from app.infrastructure.orm.models import AppGroupUser, MasterKtp, MasterPegawai, TransSts
    from app.interfaces.api import masterktp, masterpegawai, setoran_pajak

    user = SimpleNamespace(userid="local", kdgroup="adminupt", idupt=5, idkabkota=10)
    main = importlib.import_module("app.main")
    monkeypatch.setattr(main, "_get_group_permission", lambda *_: (user.kdgroup, "1", "", None, "Y"))
    client.headers["Authorization"] = "Bearer " + APPUSER_SESSIONS.create("local", timedelta(minutes=5))
    client.app.dependency_overrides[appuser.get_current_appuser] = lambda: user
    for module in (masterktp, masterpegawai, setoran_pajak):
        monkeypatch.setattr(module, "SessionLocal", session_store.SessionLocal)
    with session_store.SessionLocal.begin() as db:
        for model in (AppGroupUser, MasterKtp, MasterPegawai, TransSts):
            model.__table__.create(db.get_bind())
        for i in (1, 2):
            db.add(MasterKtp(idktp=i, nik=str(i), nama="Test", nohp="", alamat="",
                             idkabkokta=i*10, idkecamatan=i, idkelurahan=i))
            db.add(MasterPegawai(idpegawai=i, nip=str(i), nik="private", telepon="private", nama="Test", idupt=i+4, status="1"))
            db.add(TransSts(idsts=i, idupt=i+4, idbend=i, nosts=str(i), keterangan="", statbayar="1"))
    return user


@pytest.mark.parametrize("module,field", [("masterktp", "idktp"), ("masterpegawai", "idpegawai")])
def test_regional_reads(client, regional, module, field):
    url = "/api/v1/" + module + "/"
    assert [row[field] for row in client.get(url + "?search=Test").json()] == [1]
    assert client.get(url + "1").status_code == 200
    assert "private" not in client.get(url + "1").text
    assert client.get(url + "2").status_code == 404
    if module in {"masterktp", "masterpegawai"}:
        assert client.get(url + "dropdown").json()["total"] == 1
    regional.idupt = regional.idkabkota = None
    assert client.get(url).status_code == 403
    regional.kdgroup = "administrator"
    assert len(client.get(url).json()) == 2


def test_setoran_unit(client, regional):
    from app.infrastructure.repositories.setoran_pajak_repository_impl import SetoranPajakRepositoryImpl
    url = "/api/v1/setoran-pajak"
    with patch.object(SetoranPajakRepositoryImpl, "get_list") as fetch:
        fetch.return_value = SimpleNamespace(total=0, page=1, limit=10, data=[])
        for suffix in ("", "?idupt=6"):
            assert client.get(url + suffix).status_code == 200
            assert fetch.call_args.kwargs["idupt"] == 5
    for suffix in ("detail", "available-payments", "cetak"):
        assert client.get(url + "/2/" + suffix).status_code == 404
    assert client.delete(url + "/2").status_code == 404
    assert client.put(url + "/1", json={"idupt": 6}).status_code == 403
    regional.idupt = None
    assert client.get(url).status_code == 403


@pytest.mark.parametrize("params", [{"search_key": "invalid"}, {"search_value": "%"},
                                    {"objekbadanno": "%"}, {"namabadan": "a_b"}, {"alamat": "ab"}])
def test_vehicle_search_validation(client, regional, params):
    assert client.get("/api/v1/masterwp/", params=params).status_code == 422


def test_shared_throttle(client):
    with patch("app.core.access_policy.time", return_value=600):
        for _ in range(60):
            assert not RateLimit().exceeded(("/api/v1/masterwp/public", "testclient"), 60)
        response = client.get("/api/v1/masterwp/public")
        assert response.status_code == 429
        assert response.headers["Retry-After"] == "60"
        assert not RateLimit().exceeded(("/api/v1/masterwp/public", "other"), 60)


def test_password_and_year_limits():
    from pydantic import ValidationError
    from app.schemas.appuser_schema import AppUserUpdate
    from app.schemas.hitung_tarif_schema import CalculateRequest, CetakHitungTarifRequest
    for password in ("a", "Password12345", "123456789012", "$2b$badpassword"):
        with pytest.raises(ValidationError):
            AppUserUpdate(pwd=password)
    assert AppUserUpdate(pwd="Kopi dan hujan 2026").pwd
    for schema in (CalculateRequest, CetakHitungTarifRequest):
        for year in (None, 1, 30):
            assert schema(idwp=1, kdflow="11", yearcount=year).yearcount == year
        for year in (-5, 0, 31, 999):
            with pytest.raises(ValidationError):
                schema(idwp=1, kdflow="11", yearcount=year)


def test_idle_deadline():
    from app.core import session_store
    from datetime import timezone
    start = datetime.now(timezone.utc)
    with patch.object(session_store, "datetime", wraps=datetime) as clock:
        clock.now.return_value = start
        token = APPUSER_SESSIONS.create("test", timedelta(hours=2))
        clock.now.return_value = start + timedelta(minutes=25)
        assert APPUSER_SESSIONS.get_userid(token) == "test"
        clock.now.return_value = start + timedelta(minutes=56)
        assert APPUSER_SESSIONS.get_userid(token) is None


def test_leap_year_tariff():
    from app.services.masa_pajak import build_masa_pajak
    wp = SimpleNamespace(awalskp=None, akhirskp=date(2024, 2, 29))
    assert build_masa_pajak(wp, 1).akhirskp == date(2025, 2, 28)


def test_partner_employee_access():
    for group in ("jr", "adminjr", "polisi", "dealer"):
        assert not permits(group, "GET", "/api/v1/masterpegawai")


@pytest.mark.parametrize("action", ["calculate", "cetak"])
def test_invalid_tariff_returns_json(client, regional, action):
    for year in (-5, 0, 999):
        response = client.post("/api/v1/hitung-tarif/" + action, json={
            "idwp": 1, "kdflow": "11", "yearcount": year,
        })
        assert response.status_code == 422
        assert response.json()["errors"][0]["field"] == "yearcount"


def test_login_window_isolated_by_ip():
    with patch("app.core.access_policy.time", return_value=659):
        for _ in range(8):
            assert not RateLimit().exceeded(("login", "one", "user"), 8)
    with patch("app.core.access_policy.time", return_value=661):
        assert RateLimit().exceeded(("login", "one", "user"), 8)
        assert not RateLimit().exceeded(("login", "two", "user"), 8)
    with patch("app.core.access_policy.time", return_value=720):
        assert not RateLimit().exceeded(("login", "one", "user"), 8)


@pytest.mark.parametrize("group", ["dealer", "adminupt", "administrator"])
def test_appuser_scope(client, monkeypatch, group):
    from app.core import session_store
    from app.infrastructure.orm.models import AppGroupUser, AppUser, MasterKabKota, MasterPegawai, MasterUpt

    sessions = session_store.SessionLocal
    monkeypatch.setattr(appuser, "SessionLocal", sessions)
    monkeypatch.setattr(importlib.import_module("app.main"), "_get_group_permission",
                        lambda *_: (group, "1", "", None, "Y"))
    with sessions.begin() as db:
        for model in (AppGroupUser, AppUser, MasterKabKota, MasterPegawai, MasterUpt):
            model.__table__.create(db.get_bind())
        db.add_all([AppUser(userid=name, kdgroup=group, kdtahap="1") for name in ("operator", "other")])

    token = APPUSER_SESSIONS.create("operator", timedelta(minutes=2))
    client.headers["Authorization"] = f"Bearer {token}"
    url = "/api/v1/appuser/"
    admin = group == "administrator"
    expected = ["operator", "other"] if admin else ["operator"]
    assert [u["userid"] for u in client.get(url).json()] == expected
    matches = client.get(url, params={"search_key": "userid", "search_value": "other"}).json()
    assert [u["userid"] for u in matches] == (["other"] if admin else [])
    assert client.get(url + "operator").status_code == 200
    assert client.get(url + "other").status_code == (200 if admin else 403)
    assert client.put(url + "other", json={"nama": "Changed"}).status_code == (200 if admin else 403)
    if not admin:
        assert client.delete(url + "other").status_code == 403
        assert client.post(url, json={}).status_code == 403
        for field, value in (("kdgroup", "administrator"), ("idupt", 42), ("status", "1")):
            assert client.put(url + "operator", json={field: value}).status_code == 403
        result = client.put(url + "operator", json={"nama": "Self", "updated_by": "other"})
        assert result.status_code == 403
    with sessions() as db:
        assert db.get(AppUser, "other").nama == ("Changed" if admin else None)


def test_dropdown_bypasses_stview(client, monkeypatch):
    import importlib
    from app.interfaces.api import masterktp

    main = importlib.import_module("app.main")
    monkeypatch.setattr(
        main,
        "_get_group_permission",
        lambda *_: ("pendaftaran", "1", "", None, "N"),
    )
    token = APPUSER_SESSIONS.create("dropdown", timedelta(minutes=5))
    headers = {"Authorization": "Bearer " + token}

    uc = MagicMock()
    uc.get_paginated.return_value = (0, [])
    client.app.dependency_overrides[masterktp.get_usecase] = lambda: uc

    assert client.get("/api/v1/masterktp/dropdown", headers=headers).status_code == 200
    assert client.get("/api/v1/masterktp/", headers=headers).status_code == 403


def test_authenticated_dropdown_routes(client, monkeypatch):
    from app.core.access_policy import DROPDOWN_PATHS
    from app.interfaces.api import pendataan

    main = importlib.import_module("app.main")
    paths = {
        route.path for route in client.app.routes
        if route.path.endswith(("/dropdown", "/flow")) and "GET" in route.methods
    }
    assert paths == DROPDOWN_PATHS
    permission = MagicMock(return_value=("dealer", "1", "", None, "N"))
    monkeypatch.setattr(main, "_get_group_permission", permission)
    token = APPUSER_SESSIONS.create("lookup", timedelta(minutes=5))
    headers = {"Authorization": "Bearer " + token}
    overrides = client.app.dependency_overrides
    overrides[appuser.get_current_appuser] = lambda: SimpleNamespace(kdgroup="dealer", idupt=1)
    uc = MagicMock()
    uc.get_paginated.return_value = (0, [])
    uc.get_all.return_value = []
    uc.get_flows.return_value = []
    uc.get_dropdown_flows.return_value = []
    for path in sorted(paths):
        module = importlib.import_module("app.interfaces.api." + path.split("/")[3].replace("-", "_"))
        dependency = pendataan.get_pendataan_usecase if module is pendataan else module.get_usecase
        overrides[dependency] = lambda: uc
        assert client.get(path).status_code == 401
        assert client.get(path, headers=headers).status_code == 200, path
        permission.assert_called_with("lookup", None, None)

    uc.get_paginated.return_value = (1, [dict(idktp=1, nik="123", nama="Test", alamat="private")])
    result = client.get("/api/v1/masterktp/dropdown/", headers=headers)
    assert result.json()["items"] == [dict(idktp=1, nik="123", nama="Test")]
    uc.get_all.return_value = [
        SimpleNamespace(kdjnspjk=str(i), nmjnspjk=name, keterangan=None)
        for i, name in enumerate(["Other", "PKB", "PKB II"])
    ]
    result = client.get("/api/v1/jnspajak/dropdown?search=pkb&page=2&limit=1", headers=headers)
    assert result.json() == {"total": 2, "items": [
        {"kdjnspjk": "2", "nmjnspjk": "PKB II", "keterangan": None}
    ]}
    assert client.get("/api/v1/appuser/dropdown", headers=headers).status_code == 403
    assert client.put("/api/v1/jnspajak/dropdown", headers=headers).status_code == 403
    permission.return_value = ("dealer", "0", "", None, "N")
    assert client.get("/api/v1/masterpegawai/dropdown", headers=headers).status_code == 401
