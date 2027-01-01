from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.jnsmodel_repository_impl import (
    JnsModelRepositoryImpl,
)
from app.schemas.jnsmodel_schema import (
    JnsModelCreate,
    JnsModelPaginatedResponse,
    JnsModelResponse,
    JnsModelUpdate,
)
from app.usecases.jnsmodel_usecase import JnsModelUseCase

router = APIRouter(prefix="/api/v1/jnsmodel", tags=["JnsModel"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = JnsModelRepositoryImpl(db)
    return JnsModelUseCase(repo)


@router.post("/", response_model=JnsModelResponse)
def create_jnsmodel(
    payload: JnsModelCreate,
    uc: JnsModelUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.modelid,
        payload.model,
        payload.katid,
        payload.kdranmor,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=JnsModelPaginatedResponse)
def get_jnsmodels(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: str | None = None,
    uc: JnsModelUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(page=page, limit=limit, search=search)
    return {"total": total, "items": items}


@router.get("/dropdown", response_model=JnsModelPaginatedResponse)
def get_jnsmodel_dropdown(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: str | None = None,
    uc: JnsModelUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(page=page, limit=limit, search=search)
    return {"total": total, "items": items}


@router.get("/{modelid}", response_model=JnsModelResponse)
def get_jnsmodel(modelid: str, uc: JnsModelUseCase = Depends(get_usecase)):
    record = uc.get_by_id(modelid)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsModel not found",
        )
    return record


@router.put("/{modelid}", response_model=JnsModelResponse)
def update_jnsmodel(
    modelid: str,
    payload: JnsModelUpdate,
    uc: JnsModelUseCase = Depends(get_usecase),
):
    record = uc.update(
        modelid,
        payload.model,
        payload.katid,
        payload.kdranmor,
        payload.updated_by,
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsModel not found",
        )
    return record


@router.delete("/{modelid}")
def delete_jnsmodel(modelid: str, uc: JnsModelUseCase = Depends(get_usecase)):
    deleted = uc.delete(modelid)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsModel not found",
        )
    return {"message": "Deleted"}
