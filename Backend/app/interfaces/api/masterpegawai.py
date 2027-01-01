from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import region_for
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.masterpegawai_repository_impl import MasterPegawaiRepositoryImpl
from app.schemas.masterpegawai_schema import (
    MasterPegawaiCreate,
    MasterPegawaiPaginatedResponse,
    MasterPegawaiResponse,
    MasterPegawaiUpdate,
)
from app.usecases.masterpegawai_usecase import MasterPegawaiUseCase

router = APIRouter(prefix="/api/v1/masterpegawai", tags=["masterpegawai"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(user=Depends(get_current_appuser), db: Session = Depends(get_db)):
    repo = MasterPegawaiRepositoryImpl(db, region_for(user, "idupt"))
    return MasterPegawaiUseCase(repo)


@router.post("/", response_model=MasterPegawaiResponse)
def create_masterpegawai(
    payload: MasterPegawaiCreate,
    uc: MasterPegawaiUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.idktp,
        payload.nip,
        payload.nik,
        payload.nama,
        payload.idupt,
        payload.status,
        payload.jabatan,
        payload.pangkat,
        payload.golongan,
        payload.uid,
        payload.telepon,
        payload.created_by,
        payload.updated_by,
    )


def _visible(record, user):
    result = MasterPegawaiResponse.model_validate(record)
    if region_for(user, "idupt") is not None:
        result.nik = result.telepon = result.idktp = None
    return result


@router.get("/", response_model=list[MasterPegawaiResponse])
def get_masterpegawais(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: str | None = None,
    user=Depends(get_current_appuser),
    uc: MasterPegawaiUseCase = Depends(get_usecase),
):
    return [_visible(row, user) for row in uc.get_all(page=page, limit=limit, search=search)]


@router.get("/dropdown", response_model=MasterPegawaiPaginatedResponse)
def get_masterpegawai_dropdown(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: str | None = None,
    idupt: int | None = Query(None, ge=1),
    status: str | None = None,
    pegawai_status: str | None = None,
    user=Depends(get_current_appuser),
    uc: MasterPegawaiUseCase = Depends(get_usecase),
):
    effective_status = status or pegawai_status
    total, items = uc.get_paginated(
        page=page,
        limit=limit,
        search=search,
        idupt=idupt,
        status=effective_status,
    )
    return {"total": total, "items": [_visible(item, user) for item in items]}


@router.get("/{idpegawai}", response_model=MasterPegawaiResponse)
def get_masterpegawai(idpegawai: int, user=Depends(get_current_appuser), uc: MasterPegawaiUseCase = Depends(get_usecase)):
    record = uc.get_by_id(idpegawai)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterPegawai not found",
        )
    return _visible(record, user)


@router.put("/{idpegawai}", response_model=MasterPegawaiResponse)
def update_masterpegawai(
    idpegawai: int,
    payload: MasterPegawaiUpdate,
    uc: MasterPegawaiUseCase = Depends(get_usecase),
):
    record = uc.update(
        idpegawai,
        payload.idktp,
        payload.nip,
        payload.nik,
        payload.nama,
        payload.idupt,
        payload.status,
        payload.jabatan,
        payload.pangkat,
        payload.golongan,
        payload.uid,
        payload.telepon,
        payload.updated_by,
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterPegawai not found",
        )
    return record


@router.delete("/{idpegawai}")
def delete_masterpegawai(idpegawai: int, uc: MasterPegawaiUseCase = Depends(get_usecase)):
    deleted = uc.delete(idpegawai)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterPegawai not found",
        )
    return {"message": "Deleted"}
