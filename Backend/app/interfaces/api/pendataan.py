from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select

from app.core.access_policy import is_superadmin, plate
from app.core.database import SessionLocal
from app.core.menu_policy import TRANSACTIONS
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.orm.models import AppOtor, MasterKecamatan, MasterWp, MasterWpData
from app.infrastructure.repositories.pendataan_repository_impl import PendataanRepositoryImpl
from app.interfaces.api.appuser import get_current_appuser
from app.schemas.pendataan_schema import (
    CalculateTaxRequest,
    PaginatedResponse,
    PendataanAntreanDTO,
    SavePendataanRequest,
)
from app.usecases.pendataan_usecase import PendataanUsecase

router = APIRouter(prefix="/api/v1/pendataan", tags=["Pendataan Transaksi"])
bearer_scheme = HTTPBearer()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_pendataan_usecase(db=Depends(get_db)) -> PendataanUsecase:
    repository = PendataanRepositoryImpl(db)
    return PendataanUsecase(repository)


def get_current_userid(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(bearer_scheme)],
) -> str:
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token tidak valid atau sudah kedaluwarsa.",
        )
    return userid


def check_vehicle_access(db, user, idwp=None, *, outside=False, objekbadanid=None):
    """The submitted checkbox cannot establish a vehicle's actual location."""
    if is_superadmin(user.kdgroup) or db.get(AppOtor, (user.kdgroup, TRANSACTIONS["penetapan"])):
        return
    if outside:
        raise HTTPException(403, "Pencarian luar wilayah memerlukan akses Penetapan.")
    if idwp is None and objekbadanid is None:
        return
    local = select(MasterWp.idwp).join(
        MasterKecamatan, MasterKecamatan.idkecamatan == MasterWp.idkecamatan
    ).where(MasterKecamatan.idkabkota == user.idkabkota)
    if idwp is not None:
        local = local.where(MasterWp.idwp == idwp)
    if objekbadanid is not None:
        local = local.join(MasterWpData, MasterWpData.idwp == MasterWp.idwp).where(
            MasterWpData.idwpdata == objekbadanid
        )
    if not user.idkabkota or not db.scalar(local):
        raise HTTPException(403, "Kendaraan di luar wilayah akun.")


@router.get("", response_model=dict)
def get_pendataan_history(
    id_wp: int,
    page: int = 1,
    limit: int = 10,
    sort: str = "uruttgl",
    order: str = "desc",
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
    user=Depends(get_current_appuser),
    db=Depends(get_db),
):
    """
    Retrieves the paginated transaction history of a specific vehicle.
    """
    check_vehicle_access(db, user, id_wp)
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
    current_user: Annotated[str, Depends(get_current_userid)],
    page: int = 1,
    limit: int = 10,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
):
    """Lists paginated Pendataan submissions for the signed-in user's UPT area."""
    paginated_response = usecase.get_antrean_list(current_user, page=page, limit=limit)
    return _submission_list_response(paginated_response)


@router.get("/pengajuan_pendataan", response_model=dict)
def get_pengajuan_pendataan(
    current_user: Annotated[str, Depends(get_current_userid)],
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1)] = 10,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
):
    """Lists submissions for WPs registered in the signed-in user's UPT kabupaten/kota."""
    paginated_response = usecase.get_pengajuan_pendataan(current_user, page=page, limit=limit)
    return _submission_list_response(paginated_response)


def _submission_list_response(paginated_response: PaginatedResponse[PendataanAntreanDTO]) -> dict:
    return {
        "status": "success",
        "message": "Data retrieved successfully",
        "data": {
            "total": paginated_response.total,
            "page": paginated_response.page,
            "limit": paginated_response.limit,
            "items": [item.model_dump() for item in paginated_response.data]
        }
    }


@router.get("/search-nopol", response_model=dict)
def search_by_nopol(
    nopol: Annotated[str, Query(min_length=1)],
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
    luar_wilayah: bool = False,
    user=Depends(get_current_appuser),
    db=Depends(get_db),
):
    """Finds an exact plate in the user's UPT area or searches outside it with luar_wilayah."""
    if luar_wilayah:
        check_vehicle_access(db, user, outside=True)
    vehicle = usecase.search_by_nopol(plate(nopol), current_user=user.userid, luar_wilayah=luar_wilayah)
    return {
        "status": "success",
        "data": vehicle.model_dump(),
    }


@router.get("/kendaraan", response_model=dict)
def get_kendaraan(
    idwp: int,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
    user=Depends(get_current_appuser),
    db=Depends(get_db),
):
    """
    Fetches specific vehicle configurations and its current processing status (Tabel 2).
    """
    check_vehicle_access(db, user, idwp)
    kendaraan = usecase.get_kendaraan_detail(idwp=idwp)
    return {
        "status": "success",
        "data": [item.dict() for item in kendaraan],
    }


@router.post("/calculate", response_model=dict)
def calculate_tax(
    request: CalculateTaxRequest,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
    user=Depends(get_current_appuser),
    db=Depends(get_db),
):
    """Loads a vehicle by idwp or objekbadanid and returns its saved tax periods."""
    check_vehicle_access(db, user, request.idwp, outside=request.is_luar_wilayah, objekbadanid=request.objekbadanid)
    response_data = usecase.calculate_tax_simulation(request)
    return {
        "status": "success",
        "data": response_data.dict(),
    }


@router.post("/", response_model=dict)
def save_pendataan(
    payload: SavePendataanRequest,
    usecase: PendataanUsecase = Depends(get_pendataan_usecase),
    user=Depends(get_current_appuser),
    db=Depends(get_db),
):
    """
    Finalizes the assessment and locks the data into TRANSPENDATAAN and TRANSPENDATAANDET.
    """
    check_vehicle_access(db, user, payload.idwp, outside=payload.is_luar_wilayah)
    response = usecase.process_and_save_pendataan(payload, current_user=user.userid)

    return {
        "status": "success",
        "message": "Pendataan berhasil disimpan.",
        "data": response.dict(),
    }
