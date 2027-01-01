import asyncio
import importlib
from datetime import timedelta
from unittest.mock import patch

from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.core.database import Base
from app.core.error_handlers import access_denied_exception_handler, unauthorized_exception_handler
from app.core.exceptions import AccessDeniedError, UnauthorizedError
from app.core.security import hash_password, is_password_hash, verify_password
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.orm.models import AppGroupUser, AppOtor, AppUser, MasterKabKota, MasterPegawai, MasterUpt
from app.interfaces.api import appuser


def test_hash_password_returns_bcrypt_hash():
    password = "s3cret"
    hashed = hash_password(password)

    assert hashed != password
    assert is_password_hash(hashed)
    assert verify_password(password, hashed)


def test_hash_password_with_long_input_still_verifies():
    password = "a" * 100
    hashed = hash_password(password)

    assert is_password_hash(hashed)
    assert verify_password(password, hashed)
    assert not verify_password("wrong", hashed)


def test_access_denied_handler_returns_forbidden_response():
    request = Request(
        {
            "type": "http",
            "http_version": "1.1",
            "method": "GET",
            "scheme": "http",
            "path": "/api/v1/example",
            "raw_path": b"/api/v1/example",
            "query_string": b"",
            "headers": [],
            "server": ("test", 80),
            "client": ("test", 1),
        }
    )

    response = asyncio.run(
        access_denied_exception_handler(request, AccessDeniedError("Role not permitted"))
    )

    assert response.status_code == 403
    assert response.body == (
        b'{"status":"fail","message":"Role not permitted",'
        b'"detail":"Role not permitted","error_code":"ACCESS_FORBIDDEN"}'
    )


def test_unauthorized_handler_returns_authentication_error_response():
    request = Request(
        {
            "type": "http",
            "http_version": "1.1",
            "method": "GET",
            "scheme": "http",
            "path": "/api/v1/appuser/me",
            "raw_path": b"/api/v1/appuser/me",
            "query_string": b"",
            "headers": [],
            "server": ("test", 80),
            "client": ("test", 1),
        }
    )

    response = asyncio.run(
        unauthorized_exception_handler(request, UnauthorizedError("Autentikasi diperlukan."))
    )

    assert response.status_code == 401
    assert response.body == (
        b'{"status":"fail","message":"Autentikasi diperlukan.",'
        b'"error_code":"AUTHENTICATION_REQUIRED"}'
    )


def test_permission_middleware_can_wait_for_a_connection_without_blocking_cleanup(tmp_path, monkeypatch):
    with patch.object(Base.metadata, "create_all"), patch("app.infrastructure.orm.table_registry.create_tables"):
        main = importlib.import_module("app.main")

    db_engine = create_engine(f"sqlite:///{tmp_path / 'access.db'}", pool_size=1, max_overflow=0, pool_timeout=0.5)
    sessions = sessionmaker(bind=db_engine)
    for model in (AppGroupUser, AppOtor, AppUser, MasterKabKota, MasterPegawai, MasterUpt):
        model.__table__.create(db_engine)
    with sessions.begin() as db:
        db.add(AppGroupUser(kdgroup="adminupt", nmgroup="Admin UPT", stview="Y"))
        db.add(AppUser(userid="operator", kdgroup="adminupt", kdtahap=""))
        db.add(AppOtor(kdgroup="adminupt", roleid="04.04."))
    monkeypatch.setattr(main, "SessionLocal", sessions)
    monkeypatch.setattr(appuser, "SessionLocal", sessions)

    token = APPUSER_SESSIONS.create("operator", timedelta(minutes=1))
    request = Request({
        "type": "http", "method": "GET", "path": "/api/v1/pembayaran", "query_string": b"",
        "headers": [(b"authorization", f"Bearer {token}".encode())],
    })

    async def call_next(_):
        credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
        user = await asyncio.to_thread(appuser.get_current_appuser, credentials)
        assert user.userid == "operator"
        assert db_engine.pool.checkedout() == 0
        return JSONResponse({"ok": True})

    async def make_request_while_connection_is_held():
        connection = db_engine.connect()

        async def release_connection():
            await asyncio.sleep(0.01)
            connection.close()

        release = asyncio.create_task(release_connection())
        try:
            return await main.enforce_group_permissions(request, call_next)
        finally:
            await release

    try:
        response = asyncio.run(make_request_while_connection_is_held())
        assert response.status_code == 200
        with sessions.begin() as db:
            db.delete(db.get(AppOtor, ("adminupt", "04.04.")))
        denied = asyncio.run(main.enforce_group_permissions(request, call_next))
        assert denied.status_code == 403
    finally:
        APPUSER_SESSIONS.revoke(token)
        db_engine.dispose()
