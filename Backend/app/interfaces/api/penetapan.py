from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
from app.core.database import SessionLocal
from app.core.exceptions import AccessDeniedError
from app.core.session_store import APPUSER_SESSIONS
from app.domain.entities.appuser import AppUserRead
from app.infrastructure.repositories.penetapan_repository_impl import PenetapanRepositoryImpl
from app.interfaces.api.appuser import get_current_appuser
from app.schemas.penetapan_schema import (
    DeletePendataanRequest,
    ProcessPenetapanRequest,
)
from app.usecases.penetapan_usecase import PenetapanUsecase

router = APIRouter(prefix="/api/v1/penetapan", tags=["Penetapan Transaksi"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_penetapan_usecase(db=Depends(get_db), user: AppUserRead = Depends(get_current_appuser)) -> PenetapanUsecase:
    repository = PenetapanRepositoryImpl(db, idupt=require_upt(user))
    return PenetapanUsecase(repository)


def require_upt(current_user: AppUserRead) -> int:
    if not current_user.idupt:
        raise AccessDeniedError("Pengguna belum memiliki UPT.")
    return current_user.idupt


@router.get("", response_model=dict)
def get_pending_penetapan(
    nopol: str = None, 
    is_match: bool = False,
    page: int = 1,
    limit: int = 10,
    usecase: PenetapanUsecase = Depends(get_penetapan_usecase),
    current_user: AppUserRead = Depends(get_current_appuser),
):
    """
    Retrieves the list of vehicles waiting to be processed for Penetapan.
    """
    paginated_response = usecase.get_pending_list(
        nopol=nopol, is_match=is_match, page=page, limit=limit, idupt=require_upt(current_user),
    )
    return {
        "status": "success",
        "message": "Data retrieved successfully",
        "data": {
            "total": paginated_response.total,
            "page": paginated_response.page,
            "limit": paginated_response.limit,
            "items": [item.dict() for item in paginated_response.data]
        }
    }


@router.get("/{idpendataan}/detail", response_model=dict)
def get_penetapan_detail(
    idpendataan: int,
    usecase: PenetapanUsecase = Depends(get_penetapan_usecase),
):
    """
    Fetches specific calculation configurations and its current processing status for Penetapan.
    """
    detail = usecase.get_penetapan_detail(idpendataan=idpendataan)
    return {
        "status": "success",
        "data": detail.dict(),
    }


@router.get("/pendataan/spt", response_model=dict)
def get_pending_spt_by_nopol(
    nopol: Annotated[str, Query(min_length=1, max_length=30)],
    usecase: PenetapanUsecase = Depends(get_penetapan_usecase),
    current_user: AppUserRead = Depends(get_current_appuser),
):
    """Looks up pending SPTs and their tax periods for a plate in the user's UPT."""
    rows = usecase.get_pending_spt_by_nopol(nopol, idupt=require_upt(current_user))
    return {"status": "success", "data": [row.model_dump() for row in rows]}


@router.delete("/pendataan", response_model=dict)
def delete_pendataan_by_nopol(
    payload: DeletePendataanRequest,
    usecase: PenetapanUsecase = Depends(get_penetapan_usecase),
    current_user: AppUserRead = Depends(get_current_appuser),
):
    """Archives and deletes all pending SPTs in the selected transaction in the user's UPT."""
    deleted = usecase.delete_pendataan_by_nopol(
        payload.nopol, idpendataan=payload.idpendataan,
        idupt=require_upt(current_user), current_user=current_user.userid,
    )
    return {
        "status": "success",
        "message": "Data pendataan berhasil dihapus.",
        "data": [row.model_dump() for row in deleted],
    }


@router.post("/process", response_model=dict)
def process_penetapan(
    payload: ProcessPenetapanRequest,
    http_request: Request,
    usecase: PenetapanUsecase = Depends(get_penetapan_usecase),
):
    """
    Finalizes the assessment and locks the data into KOHIR, PENETAPAN and updates PENDATAAN.
    """
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    current_user_name = APPUSER_SESSIONS.require_userid(token)

    response = usecase.process_and_save_penetapan(payload, current_user=current_user_name)

    return {
        "status": "success",
        "message": "Proses Penetapan Berhasil.",
        "data": response.dict(),
    }
