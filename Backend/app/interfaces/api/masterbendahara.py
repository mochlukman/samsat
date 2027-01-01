from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.masterbendahara_repository_impl import (
    MasterBendaharaRepositoryImpl,
)
from app.usecases.masterbendahara_usecase import MasterBendaharaUseCase
from app.schemas.masterbendahara_schema import (
    MasterBendaharaCreate,
    MasterBendaharaPaginatedResponse,
    MasterBendaharaPegawaiResponse,
    MasterBendaharaResponse,
    MasterBendaharaUpdate,
)

router = APIRouter(prefix="/api/v1/masterbendahara", tags=["masterbendahara"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = MasterBendaharaRepositoryImpl(db)
    return MasterBendaharaUseCase(repo)


@router.post("/", response_model=MasterBendaharaResponse)
def create_masterbendahara(
    payload: MasterBendaharaCreate,
    uc: MasterBendaharaUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.idpegawai,
        payload.idbank,
        payload.norek,
        payload.namarek,
        payload.jnsbend,
        payload.status,
        payload.jabatan,
        payload.pangkat,
        payload.uid,
        payload.koordinator,
        payload.idreknrc,
        payload.telepon,
        payload.ket,
        payload.created_by,
        payload.updated_by,
    )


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
    master_bendahara = uc.update(
        idbend,
        payload.idpegawai,
        payload.idbank,
        payload.norek,
        payload.namarek,
        payload.jnsbend,
        payload.status,
        payload.jabatan,
        payload.pangkat,
        payload.uid,
        payload.koordinator,
        payload.idreknrc,
        payload.telepon,
        payload.ket,
        payload.updated_by,
    )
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
