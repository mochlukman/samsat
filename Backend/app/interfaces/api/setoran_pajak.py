from typing import Optional

from fastapi import APIRouter, Depends, Request

from app.core.database import SessionLocal
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.setoran_pajak_repository_impl import (
    SetoranPajakRepositoryImpl,
)
from app.schemas.setoran_pajak_schema import (
    SaveDetailRequest,
    SetoranPajakCreateRequest,
    SetoranPajakUpdateRequest,
    UpdateDetailRequest,
)
from app.usecases.setoran_pajak_usecase import SetoranPajakUsecase

router = APIRouter(prefix="/api/v1/setoran-pajak", tags=["Setoran Pajak"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db=Depends(get_db)) -> SetoranPajakUsecase:
    repository = SetoranPajakRepositoryImpl(db)
    return SetoranPajakUsecase(repository)


def _extract_user(http_request: Request) -> str:
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    return APPUSER_SESSIONS.get_userid(token) or "sysadmin"


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak
# ---------------------------------------------------------------------------

@router.get("", response_model=dict)
def get_setoran_pajak_list(
    tahun: Optional[int] = None,
    idupt: Optional[int] = None,
    nosts: Optional[str] = None,
    penyetor: Optional[str] = None,
    tglsts: Optional[str] = None,
    kdrek: Optional[str] = None,
    is_match: bool = False,
    page: int = 1,
    limit: int = 10,
    sort_by: Optional[str] = None,
    sort_dir: Optional[str] = None,
    http_request: Request = None,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns the paginated list of STS records for the Setoran Pajak table.
    Supports search by nosts, penyetor, tglsts, kdrek with exact/partial match.
    """
    current_user = _extract_user(http_request) if http_request else "sysadmin"
    result = usecase.get_list(
        tahun=tahun,
        idupt=idupt,
        nosts=nosts,
        penyetor=penyetor,
        tglsts=tglsts,
        kdrek=kdrek,
        is_match=is_match,
        page=page,
        limit=limit,
        sort_by=sort_by,
        sort_dir=sort_dir,
        current_user=current_user,
    )
    return {
        "status": "success",
        "data": {
            "total": result.total,
            "page": result.page,
            "limit": result.limit,
            "items": [item.dict() for item in result.data],
        },
    }


# ---------------------------------------------------------------------------
# POST /api/v1/setoran-pajak
# ---------------------------------------------------------------------------

@router.post("", response_model=dict)
def create_setoran_pajak(
    payload: SetoranPajakCreateRequest,
    http_request: Request,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Creates a new STS header record. Auto-generates nosts in format YYYYMMDD/{CITY}.
    """
    current_user = _extract_user(http_request)
    result = usecase.create_sts(
        request=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Data STS berhasil disimpan.",
        "data": result.dict(),
    }


# ---------------------------------------------------------------------------
# PUT /api/v1/setoran-pajak/{idsts}
# ---------------------------------------------------------------------------

@router.put("/{idsts}", response_model=dict)
def update_setoran_pajak(
    idsts: int,
    payload: SetoranPajakUpdateRequest,
    http_request: Request,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Updates an existing STS header record. Rejected if STS is finalized.
    """
    current_user = _extract_user(http_request)
    result = usecase.update_sts(
        idsts=idsts,
        request=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Data STS berhasil diperbarui.",
        "data": result.dict(),
    }


# ---------------------------------------------------------------------------
# DELETE /api/v1/setoran-pajak/{idsts}
# ---------------------------------------------------------------------------

@router.delete("/{idsts}", response_model=dict)
def delete_setoran_pajak(
    idsts: int,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Deletes an STS record and all associated detail records.
    Rejected if STS has been settled or has NTPD issued.
    """
    usecase.delete_sts(idsts=idsts)
    return {
        "status": "success",
        "message": "Data STS berhasil dihapus.",
    }


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak/bendahara
# ---------------------------------------------------------------------------

@router.get("/bendahara", response_model=dict)
def get_bendahara_list(
    http_request: Request,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns list of bendahara from the same UPT as the current user,
    used for populating the Bendahara dropdown in the create form.
    """
    current_user = _extract_user(http_request)
    result = usecase.get_bendahara_list(current_user=current_user)
    return {
        "status": "success",
        "data": [item.dict() for item in result],
    }


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak/pegawai
# ---------------------------------------------------------------------------

@router.get("/pegawai", response_model=dict)
def get_pegawai_list(
    http_request: Request,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns list of pegawai from the same UPT as the current user,
    used for selecting the signer on the print output.
    """
    current_user = _extract_user(http_request)
    result = usecase.get_pegawai_list(current_user=current_user)
    return {
        "status": "success",
        "data": [item.dict() for item in result],
    }


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak/{idsts}/detail
# ---------------------------------------------------------------------------

@router.get("/{idsts}/detail", response_model=dict)
def get_setoran_pajak_detail(
    idsts: int,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns the STS header information and all associated detail records,
    plus an aggregate summary grouped by rekening and jenis pajak.
    """
    result = usecase.get_detail(idsts=idsts)
    return {
        "status": "success",
        "data": result.dict(),
    }


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak/{idsts}/available-payments
# ---------------------------------------------------------------------------

@router.get("/{idsts}/available-payments", response_model=dict)
def get_available_payments(
    idsts: int,
    tglbayar: Optional[str] = None,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns payment records that match the given tglbayar filter
    (or the STS date if not provided) and are available to be added
    as STS detail lines.
    """
    result = usecase.get_available_payments(idsts=idsts, tglbayar=tglbayar)
    return {
        "status": "success",
        "data": [item.dict() for item in result],
    }


# ---------------------------------------------------------------------------
# POST /api/v1/setoran-pajak/{idsts}/detail
# ---------------------------------------------------------------------------

@router.post("/{idsts}/detail", response_model=dict)
def save_setoran_pajak_details(
    idsts: int,
    payload: SaveDetailRequest,
    http_request: Request,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Saves a batch of detail lines to an existing STS record.
    Maximum 15 detail records per STS.
    """
    current_user = _extract_user(http_request)
    result = usecase.save_details(
        idsts=idsts,
        request=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Detail setoran berhasil disimpan.",
        "data": result.dict(),
    }


# ---------------------------------------------------------------------------
# PUT /api/v1/setoran-pajak/{idsts}/detail/{idstsdet}
# ---------------------------------------------------------------------------

@router.put("/{idsts}/detail/{idstsdet}", response_model=dict)
def update_setoran_pajak_detail(
    idsts: int,
    idstsdet: int,
    payload: UpdateDetailRequest,
    http_request: Request,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Updates a single STS detail line.
    """
    current_user = _extract_user(http_request)
    usecase.update_detail(
        idsts=idsts,
        idstsdet=idstsdet,
        request=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Detail berhasil diperbarui.",
    }


# ---------------------------------------------------------------------------
# DELETE /api/v1/setoran-pajak/{idsts}/detail/{idstsdet}
# ---------------------------------------------------------------------------

@router.delete("/{idsts}/detail/{idstsdet}", response_model=dict)
def delete_setoran_pajak_detail(
    idsts: int,
    idstsdet: int,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Deletes a single STS detail line.
    """
    usecase.delete_detail(idsts=idsts, idstsdet=idstsdet)
    return {
        "status": "success",
        "message": "Detail berhasil dihapus.",
    }


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak/{idsts}/cetak
# ---------------------------------------------------------------------------

@router.get("/{idsts}/cetak", response_model=dict)
def get_cetak_data(
    idsts: int,
    user_signature_name: str,
    user_signature_nip: str,
    user_signature_id: int,
    format: Optional[str] = "sts",
    is_add_an: bool = False,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns all data needed to generate the STS print output (STS, Rekap, Rinci).
    """
    result = usecase.get_cetak_data(
        idsts=idsts,
        format=format,
        user_signature_name=user_signature_name,
        user_signature_nip=user_signature_nip,
        is_add_an=is_add_an,
        user_signature_id=user_signature_id,
    )
    return {
        "status": "success",
        "data": result.dict(),
    }
