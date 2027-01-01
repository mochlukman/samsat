from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.access_policy import permits
from app.core.database import SessionLocal
from app.infrastructure.repositories.masterbendahara_repository_impl import (
    MasterBendaharaRepositoryImpl,
)
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import region_for
from app.schemas.masterbendahara_schema import (
    BendaharaLookup,
    MasterBendaharaCreate,
    MasterBendaharaPaginatedResponse,
    MasterBendaharaPegawaiResponse,
    MasterBendaharaResponse,
    MasterBendaharaUpdate,
)
from app.usecases.masterbendahara_usecase import MasterBendaharaUseCase

router = APIRouter(prefix="/api/v1/masterbendahara", tags=["masterbendahara"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db), user=Depends(get_current_appuser), own_only: bool = False):
    repo = MasterBendaharaRepositoryImpl(db, region_for(user, "idupt"), own_only=own_only)
    return MasterBendaharaUseCase(repo)


@router.post("/", response_model=MasterBendaharaResponse)
def create_masterbendahara(
    payload: MasterBendaharaCreate,
    uc: MasterBendaharaUseCase = Depends(get_usecase),
):
    try:
        return uc.create(**payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/", response_model=MasterBendaharaPaginatedResponse)
def get_masterbendaharas(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search_key: str | None = None,
    search_value: str | None = None,
    uc: MasterBendaharaUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(
        page=page,
        limit=limit,
        search_key=search_key,
        search_value=search_value,
    )
    return {"total": total, "items": items}


@router.get("/employee-lookup", response_model=BendaharaLookup)
def employee_lookup(db: Session = Depends(get_db), user=Depends(get_current_appuser)):
    repo = MasterBendaharaRepositoryImpl(db, region_for(user, "idupt"))
    can_edit = permits(user.kdgroup, "POST", router.prefix)
    return BendaharaLookup(
        can_edit=can_edit,
        employees=repo.employee_lookup(include_candidates=can_edit),
    )


@router.get("/by-idupt", response_model=list[MasterBendaharaPegawaiResponse])
def get_masterbendaharas_by_idupt(
    idupt: int = Query(..., ge=1),
    uc: MasterBendaharaUseCase = Depends(get_usecase),
):
    return uc.get_with_pegawai_by_idupt(idupt)


@router.get("/{idbend}", response_model=MasterBendaharaResponse)
def get_masterbendahara(idbend: int, uc: MasterBendaharaUseCase = Depends(get_usecase)):
    master_bendahara = uc.get_by_id(idbend)
    if not master_bendahara:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterBendahara not found",
        )
    return master_bendahara


@router.put("/{idbend}", response_model=MasterBendaharaResponse)
def update_masterbendahara(
    idbend: int,
    payload: MasterBendaharaUpdate,
    uc: MasterBendaharaUseCase = Depends(get_usecase),
):
    try:
        master_bendahara = uc.update(
            idbend,
            **payload.model_dump(),
            clear_coordinator="koordinator" in payload.model_fields_set and payload.koordinator is None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if not master_bendahara:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterBendahara not found",
        )
    return master_bendahara


@router.delete("/{idbend}")
def delete_masterbendahara(idbend: int, uc: MasterBendaharaUseCase = Depends(get_usecase)):
    deleted = uc.delete(idbend)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterBendahara not found",
        )
    return {"message": "Deleted"}
