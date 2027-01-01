from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.masterkabkota_repository_impl import (
    MasterKabKotaRepositoryImpl,
)
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.usecases.masterkabkota_usecase import MasterKabKotaUseCase
from app.usecases.masterwp_usecase import MasterWpUseCase
from app.schemas.masterkabkota_schema import (
    MasterKabKotaCreate,
    MasterKabKotaPaginatedResponse,
    MasterKabKotaResponse,
    MasterKabKotaUpdate,
)
from app.schemas.transparansi_schema import (
    TransparansiDataPublikItem,
    TransparansiDataPublikResponse,
)

router = APIRouter(prefix="/api/v1/masterkabkota", tags=["masterkabkota"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = MasterKabKotaRepositoryImpl(db)
    return MasterKabKotaUseCase(repo)


@router.post("/", response_model=MasterKabKotaResponse)
def create_masterkabkota(
    payload: MasterKabKotaCreate,
    uc: MasterKabKotaUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.idprovinsi,
        payload.nmkabkota,
        payload.akronim,
        payload.ibukota,
        payload.status,
        payload.bpkbid,
        payload.kdkabkota,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=list[MasterKabKotaResponse])
def get_masterkabkotas(uc: MasterKabKotaUseCase = Depends(get_usecase)):
    return uc.get_all()


@router.get("/dropdown", response_model=MasterKabKotaPaginatedResponse)
def get_masterkabkota_dropdown(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    search: str | None = None,
    uc: MasterKabKotaUseCase = Depends(get_usecase),
):
    total, items = uc.get_paginated(page=page, limit=limit, search=search)
    return {"total": total, "items": items}


@router.get("/transparansi", response_model=TransparansiDataPublikResponse)
def get_transparansi_data_publik(
    idprovinsi: int | None = None,
    status: str | None = None,
    top: int = Query(10, ge=1, le=200),
    uc: MasterKabKotaUseCase = Depends(get_usecase),
    db: Session = Depends(get_db),
):
    if idprovinsi is None:
        kabkotas = uc.get_all()
    else:
        kabkotas = uc.get_all_by_province(idprovinsi)

    if status is not None:
        kabkotas = [kabkota for kabkota in kabkotas if kabkota.status == status]

    masterwp_uc = MasterWpUseCase(MasterWpRepositoryImpl(db))
    total_objek_pajak = masterwp_uc.count_total(idprovinsi=idprovinsi)
    counts_by_kabkota = dict(masterwp_uc.count_by_kabkota(idprovinsi=idprovinsi))

    items: list[TransparansiDataPublikItem] = []
    for kabkota in kabkotas:
        objek_pajak = int(counts_by_kabkota.get(int(kabkota.idkabkota), 0))
        persen = (objek_pajak / total_objek_pajak * 100.0) if total_objek_pajak else 0.0
        items.append(
            TransparansiDataPublikItem(
                idkabkota=int(kabkota.idkabkota),
                nmkabkota=kabkota.nmkabkota,
                objek_pajak=objek_pajak,
                persen=round(persen, 2),
            )
        )

    items.sort(key=lambda row: (row.persen, row.objek_pajak), reverse=True)
    return {
        "total_kabkota": len(kabkotas),
        "total_objek_pajak": total_objek_pajak,
        "items": items[:top],
    }


@router.get("/{idkabkota}", response_model=MasterKabKotaResponse)
def get_masterkabkota(
    idkabkota: int,
    uc: MasterKabKotaUseCase = Depends(get_usecase),
):
    master_kabkota = uc.get_by_id(idkabkota)
    if not master_kabkota:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterKabKota not found",
        )
    return master_kabkota


@router.put("/{idkabkota}", response_model=MasterKabKotaResponse)
def update_masterkabkota(
    idkabkota: int,
    payload: MasterKabKotaUpdate,
    uc: MasterKabKotaUseCase = Depends(get_usecase),
):
    master_kabkota = uc.update(
        idkabkota,
        payload.idprovinsi,
        payload.nmkabkota,
        payload.akronim,
        payload.ibukota,
        payload.status,
        payload.bpkbid,
        payload.kdkabkota,
        payload.updated_by,
    )
    if not master_kabkota:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterKabKota not found",
        )
    return master_kabkota


@router.delete("/{idkabkota}")
def delete_masterkabkota(
    idkabkota: int,
    uc: MasterKabKotaUseCase = Depends(get_usecase),
):
    deleted = uc.delete(idkabkota)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterKabKota not found",
        )
    return {"message": "Deleted"}
