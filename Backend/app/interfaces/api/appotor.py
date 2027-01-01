from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.core.database import SessionLocal
from app.infrastructure.repositories.appotor_repository_impl import AppOtorRepositoryImpl
from app.usecases.appotor_usecase import AppOtorUseCase
from app.schemas.appotor_schema import (
    AppOtorCreate,
    AppOtorResponse,
    AppOtorUpdate,
    AppOtorWithRoleResponse,
)
from app.schemas.approle_schema import AppRoleResponse
from app.infrastructure.orm.models import AppOtor as AppOtorModel
from app.infrastructure.orm.models import AppRole as AppRoleModel
from app.core.normalization import normalize_kdgroup

router = APIRouter(prefix="/api/v1/appotor", tags=["AppOtor"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = AppOtorRepositoryImpl(db)
    return AppOtorUseCase(repo)


@router.post("/", response_model=AppOtorResponse)
def create_appotor(payload: AppOtorCreate, uc: AppOtorUseCase = Depends(get_usecase)):
    return uc.create(
        payload.kdgroup,
        payload.roleid,
        payload.ket,
        payload.created_by,
        payload.updated_by,
    )


@router.post("/bulk", response_model=list[AppOtorResponse])
def create_appotor_bulk(
    payloads: list[AppOtorCreate],
    uc: AppOtorUseCase = Depends(get_usecase),
):
    return uc.create_bulk([payload.dict() for payload in payloads])


@router.get("/", response_model=list[AppOtorResponse])
def get_appotors(
    search_key: str | None = Query(None, alias="search_key"),
    search_value: str | None = Query(None, alias="search_value"),
    is_match: bool = False,
    uc: AppOtorUseCase = Depends(get_usecase),
):
    normalized_key = (search_key or "").strip() or None
    return uc.get_all(search_key=normalized_key, search_value=search_value, is_match=is_match)


@router.get("/by-kdgroup/{kdgroup}", response_model=list[AppOtorWithRoleResponse])
def get_appotors_by_kdgroup(
    kdgroup: str,
    db: Session = Depends(get_db),
):
    kdgroup = normalize_kdgroup(kdgroup)
    rows = (
        db.query(AppOtorModel, AppRoleModel)
        .outerjoin(AppRoleModel, AppOtorModel.roleid == AppRoleModel.roleid)
        .filter(AppOtorModel.kdgroup == kdgroup)
        .order_by(AppOtorModel.kdgroup.asc(), AppOtorModel.roleid.asc())
        .all()
    )
    return [
        {
            "kdgroup": app_otor.kdgroup,
            "roleid": app_otor.roleid,
            "ket": app_otor.ket,
            "created_at": app_otor.created_at,
            "created_by": app_otor.created_by,
            "updated_at": app_otor.updated_at,
            "updated_by": app_otor.updated_by,
            "role": AppRoleResponse.model_validate(app_role) if app_role else None,
        }
        for app_otor, app_role in rows
    ]


@router.get("/{kdgroup}/{roleid}", response_model=AppOtorResponse)
def get_appotor(
    kdgroup: str,
    roleid: str,
    uc: AppOtorUseCase = Depends(get_usecase),
):
    app_otor = uc.get_by_id(kdgroup, roleid)
    if not app_otor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AppOtor not found",
        )
    return app_otor


@router.put("/{kdgroup}/{roleid}", response_model=AppOtorResponse)
def update_appotor(
    kdgroup: str,
    roleid: str,
    payload: AppOtorUpdate,
    uc: AppOtorUseCase = Depends(get_usecase),
):
    app_otor = uc.update(
        kdgroup,
        roleid,
        payload.ket,
        payload.updated_by,
    )
    if not app_otor:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AppOtor not found",
        )
    return app_otor


@router.put("/bulk", response_model=list[AppOtorResponse])
def put_appotor_bulk(
    payloads: list[AppOtorCreate],
    uc: AppOtorUseCase = Depends(get_usecase),
):
    if not payloads:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payloads cannot be empty",
        )

    kdgroup = payloads[0].kdgroup
    for payload in payloads:
        if payload.kdgroup != kdgroup:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="All payloads must share the same kdgroup",
            )

    return uc.sync_bulk(kdgroup, [payload.dict() for payload in payloads])


@router.delete("/{kdgroup}/{roleid}")
def delete_appotor(
    kdgroup: str,
    roleid: str,
    uc: AppOtorUseCase = Depends(get_usecase),
):
    deleted = uc.delete(kdgroup, roleid)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="AppOtor not found",
        )
    return {"message": "Deleted"}
