from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.mastermerk_repository_impl import MasterMerkRepositoryImpl
from app.schemas.mastermerk_schema import (
    MasterMerkCreate,
    MasterMerkPaginatedResponse,
    MasterMerkResponse,
    MasterMerkUpdate,
)
from app.usecases.mastermerk_usecase import MasterMerkUseCase

router = APIRouter(prefix="/api/v1/mastermerk", tags=["mastermerk"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = MasterMerkRepositoryImpl(db)
    return MasterMerkUseCase(repo)


@router.post("/", response_model=MasterMerkResponse)
def create_mastermerk(
    payload: MasterMerkCreate,
    uc: MasterMerkUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.kdmerk,
        payload.nmmerk,
        payload.keterangan,
        payload.status,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=MasterMerkPaginatedResponse)
def get_mastermerks(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: str | None = None,
    uc: MasterMerkUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(page=page, limit=limit, search=search)
    return {"total": total, "items": items}


@router.get("/dropdown", response_model=MasterMerkPaginatedResponse)
def get_mastermerk_dropdown(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: str | None = None,
    uc: MasterMerkUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(page=page, limit=limit, search=search)
    return {"total": total, "items": items}


@router.get("/{idmerk}", response_model=MasterMerkResponse)
def get_mastermerk(idmerk: int, uc: MasterMerkUseCase = Depends(get_usecase)):
    record = uc.get_by_id(idmerk)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterMerk not found",
        )
    return record


@router.put("/{idmerk}", response_model=MasterMerkResponse)
def update_mastermerk(
    idmerk: int,
    payload: MasterMerkUpdate,
    uc: MasterMerkUseCase = Depends(get_usecase),
):
    record = uc.update(
        idmerk,
        payload.kdmerk,
        payload.nmmerk,
        payload.keterangan,
        payload.status,
        payload.updated_by,
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterMerk not found",
        )
    return record


@router.delete("/{idmerk}")
def delete_mastermerk(idmerk: int, uc: MasterMerkUseCase = Depends(get_usecase)):
    deleted = uc.delete(idmerk)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterMerk not found",
        )
    return {"message": "Deleted"}
