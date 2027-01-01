from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.jnstarif_repository_impl import JnsTarifRepositoryImpl
from app.schemas.jnstarif_schema import (
    JnsTarifCreate,
    JnsTarifPaginatedResponse,
    JnsTarifResponse,
    JnsTarifUpdate,
)
from app.usecases.jnstarif_usecase import JnsTarifUseCase

router = APIRouter(prefix="/api/v1/jnstarif", tags=["jnstarif"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = JnsTarifRepositoryImpl(db)
    return JnsTarifUseCase(repo)


@router.post("/", response_model=JnsTarifResponse)
def create_jnstarif(
    payload: JnsTarifCreate,
    uc: JnsTarifUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.kdjnstarif,
        payload.nmjnstarif,
        payload.idupt,
        payload.jnskendid,
        payload.idrekd,
        payload.status,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=JnsTarifPaginatedResponse)
def get_jnstarifs(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: str | None = Query(None),
    uc: JnsTarifUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(page=page, limit=limit, search=search)
    return {"total": total, "items": items}


@router.get("/{kdjnstarif}", response_model=JnsTarifResponse)
def get_jnstarif(kdjnstarif: str, uc: JnsTarifUseCase = Depends(get_usecase)):
    record = uc.get_by_id(kdjnstarif)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsTarif not found",
        )
    return record


@router.put("/{kdjnstarif}", response_model=JnsTarifResponse)
def update_jnstarif(
    kdjnstarif: str,
    payload: JnsTarifUpdate,
    uc: JnsTarifUseCase = Depends(get_usecase),
):
    record = uc.update(
        kdjnstarif,
        payload.nmjnstarif,
        payload.idupt,
        payload.jnskendid,
        payload.idrekd,
        payload.status,
        payload.updated_by,
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsTarif not found",
        )
    return record


@router.delete("/{kdjnstarif}")
def delete_jnstarif(kdjnstarif: str, uc: JnsTarifUseCase = Depends(get_usecase)):
    deleted = uc.delete(kdjnstarif)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsTarif not found",
        )
    return {"message": "Deleted"}
