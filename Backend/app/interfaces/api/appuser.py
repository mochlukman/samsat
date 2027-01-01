from fastapi import APIRouter, Depends, Query, HTTPException, Request, Response
from app.core.access_policy import limits
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.core.exceptions import AccessDeniedError, NotFoundError, UnauthorizedError
from app.infrastructure.repositories.appuser_repository_impl import AppUserRepositoryImpl
from app.usecases.appuser_auth_usecase import AppUserAuthUseCase
from app.usecases.appuser_usecase import AppUserUseCase
from app.schemas.appuser_schema import (
    AppUserCreate,
    AppUserLoginRequest,
    AppUserLoginResponse,
    AppUserMeResponse,
    AppUserResponse,
    AppUserUpdate,
)
from datetime import timedelta
from app.core.session_store import APPUSER_SESSIONS, COOKIE, browser_proof

router = APIRouter(prefix="/api/v1/appuser", tags=["AppUser"])
bearer_scheme = HTTPBearer(auto_error=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = AppUserRepositoryImpl(db)
    return AppUserUseCase(repo)


def get_auth_usecase(db: Session = Depends(get_db)):
    repo = AppUserRepositoryImpl(db)
    return AppUserAuthUseCase(repo)


def get_current_appuser(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    if credentials is None or not credentials.credentials:
        raise UnauthorizedError("Autentikasi diperlukan.")

    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise UnauthorizedError("Token tidak valid atau sudah kedaluwarsa.")

    with SessionLocal() as db:
        app_user = get_usecase(db).get_by_id(userid)
    if not app_user:
        raise UnauthorizedError("Pengguna tidak ditemukan.")
    return app_user


@router.post("/login", response_model=AppUserLoginResponse)
def login_appuser(payload: AppUserLoginRequest, request: Request, response: Response, uc: AppUserAuthUseCase = Depends(get_auth_usecase)):
    ip = request.client.host if request.client else "unknown"
    if limits.exceeded(("login", ip, payload.userid.strip().casefold()), 8):
        raise HTTPException(429, "Coba lagi dalam satu menit.")
    result = uc.login(payload.userid, payload.pwd, ttl=timedelta(hours=2))
    if result is None:
        raise UnauthorizedError("ID pengguna atau kata sandi tidak valid.")
    token, user = result
    if request.headers.get("X-Session-Mode") == "cookie":
        response.set_cookie(COOKIE, token, max_age=2 * 3600, secure=True, httponly=True, samesite="strict")
        token = browser_proof(token)
    return AppUserLoginResponse(access_token=token, userid=user.userid, nama=getattr(user, "nama", None))


@router.post("/logout")
def logout_appuser(response: Response, credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme)):
    if credentials is None or not credentials.credentials:
        raise UnauthorizedError("Autentikasi diperlukan.")
    APPUSER_SESSIONS.revoke(credentials.credentials)
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")
    return {"message": "Logged out"}


@router.get("/me", response_model=AppUserMeResponse)
def get_me(current_user=Depends(get_current_appuser)):
    return current_user


@router.post("/", response_model=AppUserResponse)
def create_appuser(payload: AppUserCreate, uc: AppUserUseCase = Depends(get_usecase)):
    return uc.create(
        payload.userid,
        payload.kdtahap,
        payload.kdgroup,
        payload.idupt,
        payload.pwd,
        payload.idpeg,
        payload.nik,
        payload.nama,
        payload.email,
        payload.masaaktif,
        payload.status,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=list[AppUserResponse])
def get_appusers(
    request: Request,
    search_key: str | None = Query(None, alias="search_key"),
    search_value: str | None = Query(None, alias="search_value"),
    is_match: bool = False,
    uc: AppUserUseCase = Depends(get_usecase),
):
    normalized_key = (search_key or "").strip() or None
    return uc.get_all(
        search_key=normalized_key, search_value=search_value, is_match=is_match,
        userid=request.state.appuser_scope,
    )


@router.get("/{userid}", response_model=AppUserResponse)
def get_appuser(userid: str, uc: AppUserUseCase = Depends(get_usecase)):
    app_user = uc.get_by_id(userid)
    if not app_user:
        raise NotFoundError("Pengguna aplikasi", userid)
    return app_user


@router.put("/{userid}", response_model=AppUserResponse)
def update_appuser(
    request: Request,
    userid: str,
    payload: AppUserUpdate,
    uc: AppUserUseCase = Depends(get_usecase),
):
    scope = request.state.appuser_scope
    if scope is not None:
        if payload.model_fields_set - {"nama", "email", "pwd", "updated_by"}:
            raise AccessDeniedError("Hanya nama, email, dan kata sandi yang dapat diubah.")
        payload.updated_by = scope
    app_user = uc.update(
        userid,
        payload.kdtahap,
        payload.kdgroup,
        payload.idupt,
        payload.pwd,
        payload.idpeg,
        payload.nik,
        payload.nama,
        payload.email,
        payload.masaaktif,
        payload.status,
        payload.updated_by,
    )
    if not app_user:
        raise NotFoundError("Pengguna aplikasi", userid)
    return app_user


@router.delete("/{userid}")
def delete_appuser(userid: str, uc: AppUserUseCase = Depends(get_usecase)):
    deleted = uc.delete(userid)
    if not deleted:
        raise NotFoundError("Pengguna aplikasi", userid)
    return {"message": "Deleted"}
