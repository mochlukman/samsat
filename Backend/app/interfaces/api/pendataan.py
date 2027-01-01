from typing import List

from fastapi import APIRouter, Depends, Request
from app.core.database import SessionLocal
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.pendataan_repository_impl import PendataanRepositoryImpl
from app.schemas.pendataan_schema import (
    CalculateTaxRequest,
    PendataanAntreanDTO,
    PendataanKendaraanDTO,
    SavePendataanRequest,
)
from app.usecases.pendataan_usecase import PendataanUsecase

router = APIRouter(prefix="/api/v1/pendataan", tags=["Pendataan Transaksi"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_pendataan_usecase(db=Depends(get_db)) -> PendataanUsecase:
    repository = PendataanRepositoryImpl(db)
    return PendataanUsecase(repository)


@router.get("", response_model=dict)
def get_pendataan_history(
    id_wp: int,
    page: int = 1,
    limit: int = 10,
    sort: str = "uruttgl",
    order: str = "desc",
    usecase: PendataanUsecase = Depends(get_pendataan_usecase)
):
    """
    Retrieves the paginated transaction history of a specific vehicle.
    """
    paginated_response = usecase.get_history_list(
        id_wp=id_wp,
        page=page,
        limit=limit,
        sort=sort,
        order=order,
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


@router.get("/flow", response_model=dict)
def get_dropdown_flows(usecase: PendataanUsecase = Depends(get_pendataan_usecase)):
    """
    Retrieves the list of transaction types (Pendataan parameters) from MASTERFLOW.
    """
    flow_list = usecase.get_dropdown_flows()
    return {
        "status": "success",
        "data": [item.dict() for item in flow_list],
    }


@router.get("/antrean", response_model=dict)
def get_antrean(
    http_request: Request,
    nopol: str = None, 
    is_match: bool = False,
    luar_wilayah: bool = False,
    page: int = 1,
    limit: int = 10,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase)
):
    """
    Retrieves the list of vehicles waiting to be processed for Pendataan (Tabel 1).
    """
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    current_user_name = APPUSER_SESSIONS.get_userid(token) or "sysadmin"

    paginated_response = usecase.get_antrean_list(
        current_user=current_user_name,
        nopol=nopol, 
        is_match=is_match, 
        luar_wilayah=luar_wilayah, 
        page=page, 
        limit=limit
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


@router.get("/kendaraan", response_model=dict)
def get_kendaraan(
    idwp: int,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
):
    """
    Fetches specific vehicle configurations and its current processing status (Tabel 2).
    """
    kendaraan = usecase.get_kendaraan_detail(idwp=idwp)
    return {
        "status": "success",
        "data": [item.dict() for item in kendaraan],
    }


@router.post("/calculate", response_model=dict)
def calculate_tax(
    request: CalculateTaxRequest,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
):
    """
    Retrieves tax arrears, current tax, and penalties.
    """
    response_data = usecase.calculate_tax_simulation(request)
    return {
        "status": "success",
        "data": response_data.dict(),
    }


@router.post("/", response_model=dict)
def save_pendataan(
    payload: SavePendataanRequest,
    http_request: Request,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
):
    """
    Finalizes the assessment and locks the data into TRANSPENDATAAN and TRANSPENDATAANDET.
    """
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    current_user_name = APPUSER_SESSIONS.get_userid(token) or "sysadmin"

    response = usecase.process_and_save_pendataan(payload, current_user=current_user_name)

    return {
        "status": "success",
        "message": "Pendataan berhasil disimpan.",
        "data": response.dict(),
    }
