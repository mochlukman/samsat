from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.masterrw_repository_impl import MasterRwRepositoryImpl
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import neighbourhood_area
from app.schemas.masterrw_schema import (
    MasterRwCreate,
    MasterRwPaginatedResponse,
    MasterRwResponse,
    MasterRwUpdate,
)
from app.usecases.masterrw_usecase import MasterRwUseCase

router = APIRouter(prefix="/api/v1/masterrw", tags=["masterrw"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db), user=Depends(get_current_appuser)):
    repo = MasterRwRepositoryImpl(db, neighbourhood_area(user))
    return MasterRwUseCase(repo)


@router.post("/", response_model=MasterRwResponse)
def create_masterrw(
    payload: MasterRwCreate,
    uc: MasterRwUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.idkelurahan,
        payload.alamat,
        payload.status,
        payload.kdrw,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=list[MasterRwResponse])
def get_masterrws(uc: MasterRwUseCase = Depends(get_usecase)):
    return uc.get_all()


@router.get("/by-kelurahan/{idkelurahan}", response_model=list[MasterRwResponse])
def get_masterrws_by_kelurahan(
    idkelurahan: int,
    uc: MasterRwUseCase = Depends(get_usecase),
):
    return uc.get_all_by_idkelurahan(idkelurahan)


@router.get("/dropdown", response_model=MasterRwPaginatedResponse)
def get_masterrw_dropdown(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    idkelurahan: int | None = Query(None, ge=1),
    search: str | None = None,
    uc: MasterRwUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(
        page=page,
        limit=limit,
        idkelurahan=idkelurahan,
        search=search,
    )
    dropdown_items = []
    for item in items:
        label = item.kdrw or str(item.idrw)
        dropdown_items.append(
            {
                "idrw": item.idrw,
                "kdrw": item.kdrw,
                "label": label,
                "value": label,
            }
        )
    return {"total": total, "items": dropdown_items}


@router.get("/{idrw}", response_model=MasterRwResponse)
def get_masterrw(idrw: int, uc: MasterRwUseCase = Depends(get_usecase)):
    master_rw = uc.get_by_id(idrw)
    if not master_rw:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterRw not found",
        )
    return master_rw


@router.put("/{idrw}", response_model=MasterRwResponse)
def update_masterrw(
    idrw: int,
    payload: MasterRwUpdate,
    uc: MasterRwUseCase = Depends(get_usecase),
):
    master_rw = uc.update(
        idrw,
        payload.idkelurahan,
        payload.alamat,
        payload.status,
        payload.kdrw,
        payload.updated_by,
    )
    if not master_rw:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterRw not found",
        )
    return master_rw


@router.delete("/{idrw}")
def delete_masterrw(idrw: int, uc: MasterRwUseCase = Depends(get_usecase)):
    deleted = uc.delete(idrw)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterRw not found",
        )
    return {"message": "Deleted"}
