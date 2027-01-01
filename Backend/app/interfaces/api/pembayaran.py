from typing import Optional

from fastapi import APIRouter, Depends, Request

from app.core.database import SessionLocal
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.pembayaran_repository_impl import (
    PembayaranRepositoryImpl,
)
from app.schemas.pembayaran_schema import ProcessPembayaranRequest, CetakPembayaranRequest, SynchronizePembayaranRequest, UpdateNoseriRequest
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
    return APPUSER_SESSIONS.get_userid(token) or "sysadmin"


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
    page: int = 1,
    limit: int = 10,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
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
# PATCH /api/v1/pembayaran/{idpenetapan}/validasi-polisi
# ---------------------------------------------------------------------------

@router.patch("/{idpenetapan}/validasi-polisi", response_model=dict)
def validasi_polisi(
    idpenetapan: int,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Polisi validates the SKP for payment approval.
    Only callable by users with kdgroup='polisi'.
    current_user is resolved from the Authorization Bearer token.
    """
    current_user = _extract_user(http_request)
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
    Processes the payment: validates prerequisites (JR + Polisi validated,
    not yet paid), generates a 16-digit Kode Bayar, update transitions status to KB.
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
def process_pembayaran(
    payload: CetakPembayaranRequest,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Print payment billing info: return data for printing payment billing.
    """
    result = usecase.cetak_pembayaran(
        request=payload,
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
def process_pembayaran(
    payload: SynchronizePembayaranRequest,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Mock api for complete payment billing: updates NTB, transition status, and statbayar.
    """
    result = usecase.sinkronisasi_bank(
        request=payload,
    )
    return {
        "status": "success",
        "message": "Sinkronisasi berhasil.",
    }

# ---------------------------------------------------------------------------
# PATCH /api/v1/pembayaran/update-noseri
# ---------------------------------------------------------------------------

@router.patch("/update-noseri", response_model=dict)
def update_noseri(
    payload: UpdateNoseriRequest,
    http_request: Request,
    usecase: PembayaranUsecase = Depends(get_pembayaran_usecase),
):
    """
    Polisi validates the SKP for payment approval.
    Only callable by users with kdgroup='polisi'.
    current_user is resolved from the Authorization Bearer token.
    """
    current_user = _extract_user(http_request)
    result = usecase.update_noseri(
        payload=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Update No Seri berhasil.",
    }