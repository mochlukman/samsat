from fastapi import APIRouter, Depends, Request
from app.core.database import SessionLocal
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.penetapan_repository_impl import PenetapanRepositoryImpl
from app.schemas.penetapan_schema import (
    ProcessPenetapanRequest
)
from app.usecases.penetapan_usecase import PenetapanUsecase

router = APIRouter(prefix="/api/v1/penetapan", tags=["Penetapan Transaksi"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_penetapan_usecase(db=Depends(get_db)) -> PenetapanUsecase:
    repository = PenetapanRepositoryImpl(db)
    return PenetapanUsecase(repository)


@router.get("", response_model=dict)
def get_pending_penetapan(
    nopol: str = None, 
    is_match: bool = False,
    page: int = 1,
    limit: int = 10,
    usecase: PenetapanUsecase = Depends(get_penetapan_usecase)
):
    """
    Retrieves the list of vehicles waiting to be processed for Penetapan.
    """
    paginated_response = usecase.get_pending_list(nopol=nopol, is_match=is_match, page=page, limit=limit)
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
    current_user_name = APPUSER_SESSIONS.get_userid(token) or "sysadmin"

    response = usecase.process_and_save_penetapan(payload, current_user=current_user_name)

    return {
        "status": "success",
        "message": "Proses Penetapan Berhasil.",
        "data": response.dict(),
    }
