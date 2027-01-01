from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request

from app.core.database import SessionLocal
from app.core.exceptions import AccessDeniedError
from app.core.session_store import APPUSER_SESSIONS
from app.domain.entities.appuser import AppUserRead
from app.infrastructure.repositories.pembayaran_repository_impl import (
    PembayaranRepositoryImpl,
)
from app.interfaces.api.appuser import get_current_appuser
from app.schemas.pembayaran_schema import (
    ProcessPembayaranRequest,
    CetakPembayaranRequest,
    SynchronizePembayaranRequest,
    SynchronizePembayaranV2Request,
    SynchronizePembayaranV2Response,
    UpdateNoseriRequest,
)
from app.usecases.pembayaran_usecase import PembayaranUsecase

router = APIRouter(prefix="/api/v1/pembayaran", tags=["Pembayaran Transaksi"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_pembayaran_usecase(db=Depends(get_db)) -> PembayaranUsecase:
    repository = PembayaranRepositoryImpl(db)
    return PembayaranUsecase(repository)


def _extract_user(http_request: Request) -> str:
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    return APPUSER_SESSIONS.require_userid(token)


def _require_upt(current_user: AppUserRead) -> int:
    if not current_user.idupt:
        raise AccessDeniedError("Pengguna belum memiliki UPT.")
    return current_user.idupt


# ---------------------------------------------------------------------------
# GET /api/v1/pembayaran
# ---------------------------------------------------------------------------

@router.get("", response_model=dict)
def get_pembayaran_list(
    nopol: Optional[str] = None,
    nokohir: Optional[str] = None,
    nomor_lama: Optional[str] = None,
    nama_pemilik: Optional[str] = None,
    tglpenetapan: Optional[str] = None,
    tgljatuhtempo: Optional[str] = None,
    tglbayar: Optional[str] = None,
    is_match: bool = False,
    is_skp_lokal: bool = True,
    page: int = 1,
    limit: int = 10,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
    current_user: AppUserRead = Depends(get_current_appuser),
):
    """
    Returns the paginated list of Pembayaran records (SKP/SKP_KETETAPAN
    status) ready for JR/Polisi validation and payment processing.
    """
    result = usecase.get_list(
        nopol=nopol,
        nokohir=nokohir,
        nomor_lama=nomor_lama,
        nama_pemilik=nama_pemilik,
        tglpenetapan=tglpenetapan,
        tgljatuhtempo=tgljatuhtempo,
        tglbayar=tglbayar,
        is_match=is_match,
        is_skp_lokal=is_skp_lokal,
        idupt=_require_upt(current_user) if is_skp_lokal else current_user.idupt,
        page=page,
        limit=limit,
    )
    return {
        "status": "success",
        "message": "Data retrieved successfully",
        "data": {
            "total": result.total,
            "page": result.page,
            "limit": result.limit,
            "items": [item.dict() for item in result.data],
        },
    }


@router.get("/calculate", response_model=dict, dependencies=[Depends(get_current_appuser)])
def calculate_pembayaran(
    nopol: str = Query(..., min_length=1),
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """Return unpaid assessments, their validation labels, and the total amount due."""
    items = usecase.calculate(nopol)
    total_harusbayar = sum((item.harusbayar for item in items), Decimal("0"))
    return {
        "status": "success",
        "total_harusbayar": str(total_harusbayar),
        "data": [item.model_dump(mode="json") for item in items],
    }


# ---------------------------------------------------------------------------
# GET /api/v1/pembayaran/{idpenetapan}/detail
# ---------------------------------------------------------------------------

@router.get("/{idpenetapan}/detail", response_model=dict)
def get_pembayaran_detail(
    idpenetapan: int,
    http_request: Request,
    is_calculate_all_skp: bool = False,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Returns the full detail of a single Pembayaran record, used to
    pre-fill the Payment form with tax breakdown and vehicle data.
    """
    current_user = _extract_user(http_request)
    detail = usecase.get_detail(
        idpenetapan=idpenetapan,
        current_user=current_user,
        is_calculate_all_skp=is_calculate_all_skp,
    )
    return {
        "status": "success",
        "data": detail.dict(),
    }


# ---------------------------------------------------------------------------
# GET /api/v1/pembayaran/{idpenetapan}/validasi-jr
# ---------------------------------------------------------------------------

@router.get("/{idpenetapan}/validasi-jr", response_model=dict)
def validasi_jr(
    idpenetapan: int,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """Return the SWD ketetapan detail linked to the submitted PKB ID without recording approval."""
    result = usecase.validasi_jr(idpenetapan, _extract_user(http_request))
    return {"status": "success", "data": result.dict()}


# ---------------------------------------------------------------------------
# PATCH approval and reversal for JR and Polisi
# ---------------------------------------------------------------------------

@router.patch("/{idpenetapan}/validasi-jr", response_model=dict)
def approve_jr(
    idpenetapan: int, http_request: Request, cancel: bool = False,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    result = usecase.change_validation(idpenetapan, _extract_user(http_request), "jr", cancel)
    return {"status": "success", "data": result.model_dump()}


@router.patch("/{idpenetapan}/validasi-polisi", response_model=dict)
def validasi_polisi(
    idpenetapan: int,
    http_request: Request,
    cancel: bool = False,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Validates the SKP by setting the same kohir's PNBP fine to zero with today's date.
    The submitted PKB assessment ID is preserved in the response.
    Police and police administrators may also revoke approval before billing.
    current_user is resolved from the Authorization Bearer token.
    """
    current_user = _extract_user(http_request)
    if cancel:
        result = usecase.change_validation(idpenetapan, current_user, "polisi", True)
        return {"status": "success", "data": result.model_dump()}
    result = usecase.validasi_polisi(
        idpenetapan=idpenetapan,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Validasi Polisi berhasil.",
        "data": result.dict(),
    }


# ---------------------------------------------------------------------------
# POST /api/v1/pembayaran/process
# ---------------------------------------------------------------------------

@router.post("/process", response_model=dict)
def process_pembayaran(
    payload: ProcessPembayaranRequest,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Posts each validated assessment component and generates its receipt number.
    Only callable by Admin UPTB.
    """
    current_user = _extract_user(http_request)
    result = usecase.process_pembayaran(
        request=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Pembayaran berhasil diproses.",
        "data": result.dict(),
    }


# ---------------------------------------------------------------------------
# POST /api/v1/pembayaran/{idpenetapan}/batal
# ---------------------------------------------------------------------------

@router.post("/{idpenetapan}/batal", response_model=dict)
def batal_pembayaran(
    idpenetapan: int,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Cancels a processed payment: reverts statbayar, clears tglbayar/jmlbayar,
    and reverts status from KB back to SKP (non-K plates) or
    SKP_KETETAPAN (K plates).
    """
    current_user = _extract_user(http_request)
    usecase.batal_pembayaran(
        idpenetapan=idpenetapan,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Pembayaran berhasil dibatalkan.",
    }

# ---------------------------------------------------------------------------
# POST /api/v1/pembayaran/cetak
# ---------------------------------------------------------------------------

@router.post("/cetak", response_model=dict)
def cetak_pembayaran(
    payload: CetakPembayaranRequest,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Print payment billing info: return data for printing payment billing.
    """
    result = usecase.cetak_pembayaran(
        request=payload, current_user=_extract_user(http_request),
    )
    return {
        "status": "success",
        "message": "Cetak berhasil diproses.",
        "data": result.dict(),
    }

# ---------------------------------------------------------------------------
# POST /api/v1/pembayaran/sinkronisasi-bank
# ---------------------------------------------------------------------------

@router.post("/sinkronisasi-bank", response_model=dict)
def sinkronisasi_bank(
    payload: SynchronizePembayaranRequest,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Records the NTPD for a posted payment and completes older pending payments.
    """
    result = usecase.sinkronisasi_bank(
        request=payload,
    )
    return {
        "status": "success",
        "message": "Sinkronisasi berhasil.",
    }

@router.post("/sinkronisasi-bank-v2", response_model=SynchronizePembayaranV2Response)
def sinkronisasi_bank_v2(
    payload: SynchronizePembayaranV2Request,
    current_user: AppUserRead = Depends(get_current_appuser),
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """Confirm a posted payment using the SP_PG_PAY billing and NTPD rules."""
    return usecase.sinkronisasi_bank_v2(payload, current_user.userid)


# ---------------------------------------------------------------------------
# PATCH /api/v1/pembayaran/update-noseri
# ---------------------------------------------------------------------------

@router.patch("/update-noseri", response_model=dict)
def update_noseri(
    payload: UpdateNoseriRequest,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """Update semua komponen satu SKP atau beberapa SKP sesuai SP_HIST_SETOR_EDT."""
    current_user = _extract_user(http_request)
    usecase.update_noseri(
        payload=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Update No Seri berhasil.",
    }
