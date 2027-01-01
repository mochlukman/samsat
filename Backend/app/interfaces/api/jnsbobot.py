from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.repositories.jnsbobot_repository_impl import JnsBobotRepositoryImpl
from app.schemas.jnsbobot_schema import (
    JnsBobotCreate,
    JnsBobotResponse,
    JnsBobotUpdate,
)
from app.usecases.jnsbobot_usecase import JnsBobotUseCase

router = APIRouter(prefix="/api/v1/jnsbobot", tags=["jnsbobot"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = JnsBobotRepositoryImpl(db)
    return JnsBobotUseCase(repo)


@router.post("/", response_model=JnsBobotResponse)
def create_jnsbobot(
    payload: JnsBobotCreate,
    uc: JnsBobotUseCase = Depends(get_usecase),
):
    return uc.create(
        payload.bobot,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=list[JnsBobotResponse])
def get_jnsbobot(uc: JnsBobotUseCase = Depends(get_usecase)):
    return uc.get_all()


@router.get("/{bobotid}", response_model=JnsBobotResponse)
def get_jnsbobot_by_id(
    bobotid: int,
    uc: JnsBobotUseCase = Depends(get_usecase),
):
    record = uc.get_by_id(bobotid)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsBobot not found",
        )
    return record


@router.put("/{bobotid}", response_model=JnsBobotResponse)
def update_jnsbobot(
    bobotid: int,
    payload: JnsBobotUpdate,
    uc: JnsBobotUseCase = Depends(get_usecase),
):
    record = uc.update(
        bobotid,
        payload.bobot,
        payload.updated_by,
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsBobot not found",
        )
    return record


@router.delete("/{bobotid}")
def delete_jnsbobot(bobotid: int, uc: JnsBobotUseCase = Depends(get_usecase)):
    deleted = uc.delete(bobotid)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="JnsBobot not found",
        )
    return {"message": "Deleted"}
