from urllib.parse import unquote
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.infrastructure.repositories.approle_repository_impl import AppRoleRepositoryImpl
from app.usecases.approle_usecase import AppRoleUseCase
from app.schemas.approle_schema import AppRoleCreate, AppRoleResponse, AppRoleUpdate

router = APIRouter(prefix="/api/v1/approle", tags=["AppRole"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = AppRoleRepositoryImpl(db)
    return AppRoleUseCase(repo)


@router.post("/", response_model=AppRoleResponse)
def create_approle(payload: AppRoleCreate, uc: AppRoleUseCase = Depends(get_usecase)):
    return uc.create(
        payload.roleid,
        payload.idapp,
        payload.role,
        payload.role_type,
        payload.menuid,
        payload.parentid,
        payload.bantuan,
        payload.link,
        payload.icon,
        payload.kdlevel,
        payload.is_show,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=list[AppRoleResponse])
def get_approles(
    search_key: str | None = Query(None, alias="search_key"),
    search_value: str | None = Query(None, alias="search_value"),
    is_match: bool = False,
    uc: AppRoleUseCase = Depends(get_usecase),
):
    normalized_key = (search_key or "").strip() or None
    return uc.get_all(search_key=normalized_key, search_value=search_value, is_match=is_match)


@router.get("/{roleid}", response_model=AppRoleResponse)
def get_approle(roleid: str, uc: AppRoleUseCase = Depends(get_usecase)):
    print(roleid)
    decoded_roleid = unquote(roleid)
    print(decoded_roleid)
    app_role = uc.get_by_id(decoded_roleid)
    if not app_role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AppRole not found")
    return app_role


@router.put("/{roleid}", response_model=AppRoleResponse)
def update_approle(
    roleid: str,
    payload: AppRoleUpdate,
    uc: AppRoleUseCase = Depends(get_usecase),
):
    decoded_roleid = unquote(roleid)
    app_role = uc.update(
        decoded_roleid,
        payload.idapp,
        payload.role,
        payload.role_type,
        payload.menuid,
        payload.parentid,
        payload.bantuan,
        payload.link,
        payload.icon,
        payload.kdlevel,
        payload.is_show,
        payload.updated_by,
    )
    if not app_role:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AppRole not found")
    return app_role


@router.delete("/{roleid}")
def delete_approle(roleid: str, uc: AppRoleUseCase = Depends(get_usecase)):
    decoded_roleid = unquote(roleid)
    deleted = uc.delete(decoded_roleid)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AppRole not found")
    return {"message": "Deleted"}
