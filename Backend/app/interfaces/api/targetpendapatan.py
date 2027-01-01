from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.targetpendapatan_repository_impl import (
    TargetPendapatanRepositoryImpl,
)
from app.schemas.targetpendapatan_schema import (
    TargetPendapatanCreate,
    TargetPendapatanResponse,
    TargetPendapatanUpdate,
)
from app.usecases.targetpendapatan_usecase import TargetPendapatanUseCase

router = APIRouter(prefix="/api/v1/targetpendapatan", tags=["targetpendapatan"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = TargetPendapatanRepositoryImpl(db)
    return TargetPendapatanUseCase(repo)


@router.post("/", response_model=TargetPendapatanResponse)
def create_targetpendapatan(
    payload: TargetPendapatanCreate,
    uc: TargetPendapatanUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.idjnsd,
        payload.tahun,
        payload.targetnilai,
        payload.status,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=list[TargetPendapatanResponse])
def get_targetpendapatans(uc: TargetPendapatanUseCase = Depends(get_usecase)):
    return uc.get_all()


@router.get("/{idtargetd}", response_model=TargetPendapatanResponse)
def get_targetpendapatan(
    idtargetd: int,
    uc: TargetPendapatanUseCase = Depends(get_usecase),
):
    target_pendapatan = uc.get_by_id(idtargetd)
    if not target_pendapatan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="TargetPendapatan not found",
        )
    return target_pendapatan


@router.put("/{idtargetd}", response_model=TargetPendapatanResponse)
def update_targetpendapatan(
    idtargetd: int,
    payload: TargetPendapatanUpdate,
    uc: TargetPendapatanUseCase = Depends(get_usecase),
):
    target_pendapatan = uc.update(
        idtargetd,
        payload.idjnsd,
        payload.tahun,
        payload.targetnilai,
        payload.status,
        payload.updated_by,
    )
    if not target_pendapatan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="TargetPendapatan not found",
        )
    return target_pendapatan


@router.delete("/{idtargetd}")
def delete_targetpendapatan(
    idtargetd: int,
    uc: TargetPendapatanUseCase = Depends(get_usecase),
):
    deleted = uc.delete(idtargetd)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="TargetPendapatan not found",
        )
    return {"message": "Deleted"}
