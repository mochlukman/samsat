from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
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
from app.core.session_store import APPUSER_SESSIONS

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
    uc: AppUserUseCase = Depends(get_usecase),
):
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    app_user = uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return app_user


@router.post("/login", response_model=AppUserLoginResponse)
def login_appuser(payload: AppUserLoginRequest, uc: AppUserAuthUseCase = Depends(get_auth_usecase)):
    result = uc.login(payload.userid, payload.pwd, ttl=timedelta(hours=8))
    if result is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid userid or password")
    token, user = result
    return AppUserLoginResponse(access_token=token, userid=user.userid, nama=getattr(user, "nama", None))


@router.post("/logout")
def logout_appuser(credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme)):
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    APPUSER_SESSIONS.revoke(credentials.credentials)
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
    search_key: str | None = Query(None, alias="search_key"),
    search_value: str | None = Query(None, alias="search_value"),
    is_match: bool = False,
    uc: AppUserUseCase = Depends(get_usecase),
):
    normalized_key = (search_key or "").strip() or None
    return uc.get_all(search_key=normalized_key, search_value=search_value, is_match=is_match)


@router.get("/{userid}", response_model=AppUserResponse)
def get_appuser(userid: str, uc: AppUserUseCase = Depends(get_usecase)):
    app_user = uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AppUser not found")
    return app_user


@router.put("/{userid}", response_model=AppUserResponse)
def update_appuser(
    userid: str,
    payload: AppUserUpdate,
    uc: AppUserUseCase = Depends(get_usecase),
):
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
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AppUser not found")
    return app_user


@router.delete("/{userid}")
def delete_appuser(userid: str, uc: AppUserUseCase = Depends(get_usecase)):
    deleted = uc.delete(userid)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AppUser not found")
    return {"message": "Deleted"}
