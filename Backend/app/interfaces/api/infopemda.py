from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.infopemda_repository_impl import InfoPemdaRepositoryImpl
from app.usecases.infopemda_usecase import InfoPemdaUseCase
from app.schemas.infopemda_schema import (
    InfoPemdaCreate,
    InfoPemdaResponse,
    InfoPemdaUpdate,
)

router = APIRouter(prefix="/api/v1/infopemda", tags=["infopemda"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = InfoPemdaRepositoryImpl(db)
    return InfoPemdaUseCase(repo)


@router.post("/", response_model=InfoPemdaResponse)
def create_infopemda(
    payload: InfoPemdaCreate,
    uc: InfoPemdaUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.pemdaid,
        payload.nomor,
        payload.namaparam,
        payload.paramvalue,
        payload.paramnumvalue,
        payload.unit,
        payload.isvisible,
        payload.isupdateable,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=list[InfoPemdaResponse])
def get_infopemdas(uc: InfoPemdaUseCase = Depends(get_usecase)):
    return uc.get_all()


@router.get("/{pemdaid}", response_model=InfoPemdaResponse)
def get_infopemda(
    pemdaid: str,
    uc: InfoPemdaUseCase = Depends(get_usecase),
):
    info_pemda = uc.get_by_id(pemdaid)
    if not info_pemda:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="InfoPemda not found",
        )
    return info_pemda


@router.put("/{pemdaid}", response_model=InfoPemdaResponse)
def update_infopemda(
    pemdaid: str,
    payload: InfoPemdaUpdate,
    uc: InfoPemdaUseCase = Depends(get_usecase),
):
    info_pemda = uc.update(
        pemdaid,
        payload.nomor,
        payload.namaparam,
        payload.paramvalue,
        payload.paramnumvalue,
        payload.unit,
        payload.isvisible,
        payload.isupdateable,
        payload.updated_by,
    )
    if not info_pemda:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="InfoPemda not found",
        )
    return info_pemda


@router.delete("/{pemdaid}")
def delete_infopemda(pemdaid: str, uc: InfoPemdaUseCase = Depends(get_usecase)):
    deleted = uc.delete(pemdaid)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="InfoPemda not found",
        )
    return {"message": "Deleted"}
