from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.mastertarif_repository_impl import (
    MasterTarifRepositoryImpl,
)
from app.usecases.mastertarif_usecase import MasterTarifUseCase
from app.schemas.mastertarif_schema import (
    MasterTarifCreate,
    MasterTarifPaginatedResponse,
    MasterTarifResponse,
    MasterTarifUpdate,
)

router = APIRouter(prefix="/api/v1/mastertarif", tags=["mastertarif"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = MasterTarifRepositoryImpl(db)
    return MasterTarifUseCase(repo)


@router.post("/", response_model=MasterTarifResponse)
def create_mastertarif(
    payload: MasterTarifCreate,
    uc: MasterTarifUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.kdjnstarif,
        payload.namatarif,
        payload.nilaitarif,
        payload.status,
        payload.idmerk,
        payload.tipe,
        payload.thnbuat,
        payload.bobot,
        payload.nilaijual,
        payload.kodebbm,
        payload.cylinder,
        payload.golbs,
        payload.golum,
        payload.kdumum,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=MasterTarifPaginatedResponse)
def get_mastertarifs(
    page: int = Query(1, ge=1, description="Page number (1-based)"),
    limit: int = Query(20, ge=1, le=200, description="Items per page (default 20)"),
    search: str | None = Query(
        None,
        description="Search by kdjnstarif/namatarif/tipe/kodebbm/golbs/golum/kdumum",
    ),
    idrekd: int | None = Query(
        None,
        description="Filter by idrekd (join via jnstarif.kdjnstarif)",
    ),
    uc: MasterTarifUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(
        page=page,
        limit=limit,
        search=search,
        idrekd=idrekd,
    )
    return {"total": total, "items": items}


@router.get("/{idtarif}", response_model=MasterTarifResponse)
def get_mastertarif(idtarif: int, uc: MasterTarifUseCase = Depends(get_usecase)):
    master_tarif = uc.get_by_id(idtarif)
    if not master_tarif:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterTarif not found",
        )
    return master_tarif


@router.put("/{idtarif}", response_model=MasterTarifResponse)
def update_mastertarif(
    idtarif: int,
    payload: MasterTarifUpdate,
    uc: MasterTarifUseCase = Depends(get_usecase),
):
    master_tarif = uc.update(
        idtarif,
        payload.kdjnstarif,
        payload.namatarif,
        payload.nilaitarif,
        payload.status,
        payload.idmerk,
        payload.tipe,
        payload.thnbuat,
        payload.bobot,
        payload.nilaijual,
        payload.kodebbm,
        payload.cylinder,
        payload.golbs,
        payload.golum,
        payload.kdumum,
        payload.updated_by,
    )
    if not master_tarif:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterTarif not found",
        )
    return master_tarif


@router.delete("/{idtarif}")
def delete_mastertarif(idtarif: int, uc: MasterTarifUseCase = Depends(get_usecase)):
    deleted = uc.delete(idtarif)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterTarif not found",
        )
    return {"message": "Deleted"}
