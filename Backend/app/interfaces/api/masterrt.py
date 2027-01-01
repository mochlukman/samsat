from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.masterrt_repository_impl import MasterRtRepositoryImpl
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import neighbourhood_area
from app.schemas.masterrt_schema import (
    MasterRtCreate,
    MasterRtPaginatedResponse,
    MasterRtResponse,
    MasterRtUpdate,
)
from app.usecases.masterrt_usecase import MasterRtUseCase

router = APIRouter(prefix="/api/v1/masterrt", tags=["masterrt"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db), user=Depends(get_current_appuser)):
    repo = MasterRtRepositoryImpl(db, neighbourhood_area(user))
    return MasterRtUseCase(repo)


@router.post("/", response_model=MasterRtResponse)
def create_masterrt(
    payload: MasterRtCreate,
    uc: MasterRtUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.idrw,
        payload.status,
        payload.kdrt,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=list[MasterRtResponse])
def get_masterrts(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    idrw: int | None = Query(None, ge=1),
    uc: MasterRtUseCase = Depends(get_usecase),
):
    _, items = uc.get_paginated(page=page, limit=limit, idrw=idrw)
    return items


@router.get("/dropdown", response_model=MasterRtPaginatedResponse)
def get_masterrt_dropdown(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    idrw: int | None = Query(None, ge=1),
    search: str | None = None,
    uc: MasterRtUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(page=page, limit=limit, idrw=idrw, search=search)
    return {"total": total, "items": items}


@router.get("/{idrt}", response_model=MasterRtResponse)
def get_masterrt(idrt: int, uc: MasterRtUseCase = Depends(get_usecase)):
    master_rt = uc.get_by_id(idrt)
    if not master_rt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterRt not found",
        )
    return master_rt


@router.put("/{idrt}", response_model=MasterRtResponse)
def update_masterrt(
    idrt: int,
    payload: MasterRtUpdate,
    uc: MasterRtUseCase = Depends(get_usecase),
):
    master_rt = uc.update(
        idrt,
        payload.idrw,
        payload.status,
        payload.kdrt,
        payload.updated_by,
    )
    if not master_rt:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterRt not found",
        )
    return master_rt


@router.delete("/{idrt}")
def delete_masterrt(idrt: int, uc: MasterRtUseCase = Depends(get_usecase)):
    deleted = uc.delete(idrt)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterRt not found",
        )
    return {"message": "Deleted"}
