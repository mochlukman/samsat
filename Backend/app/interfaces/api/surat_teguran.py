from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.surat_teguran_repository_impl import (
    SuratTeguranRepositoryImpl,
)
from app.usecases.surat_teguran_usecase import SuratTeguranUsecase

router = APIRouter(prefix="/api/v1/surat-teguran", tags=["Surat Teguran"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)) -> SuratTeguranUsecase:
    return SuratTeguranUsecase(SuratTeguranRepositoryImpl(db))


def _extract_user(http_request: Request) -> str:
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    return APPUSER_SESSIONS.require_userid(token)


@router.get("/search", response_model=dict)
def search_surat_teguran(
    objekbadanno: str,
    http_request: Request,
    usecase: SuratTeguranUsecase = Depends(get_usecase),
):
    result = usecase.search_by_objekbadanno(
        objekbadanno=objekbadanno,
        current_user=_extract_user(http_request),
    )
    return {
        "status": "success",
        "data": [item.dict() for item in result],
    }