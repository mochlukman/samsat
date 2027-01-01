from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.normalization import normalize_kdgroup
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.orm.models import AppUser
from app.infrastructure.repositories.ketetapan_repository_impl import (
    KetetapanRepositoryImpl,
)
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import region_for
from app.schemas.ketetapan_schema import CalculateDendaRequest, UpdateDendaRequest
from app.usecases.ketetapan_usecase import KetetapanUsecase

router = APIRouter(prefix="/api/v1/ketetapan", tags=["Ketetapan Transaksi"])
bearer_scheme = HTTPBearer(auto_error=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_ketetapan_usecase(db=Depends(get_db), user=Depends(get_current_appuser)) -> KetetapanUsecase:
    central = normalize_kdgroup(user.kdgroup) in {"administrator", "bapenda", "adminpol", "adminjr"}
    repository = KetetapanRepositoryImpl(db, None if central else region_for(user, "idkabkota"))
    return KetetapanUsecase(repository)


def _extract_user(http_request: Request) -> str:
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    return APPUSER_SESSIONS.require_userid(token)


def _get_list_kdgroup(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> str | None:
    if credentials is None:
        return None
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(401, "Token tidak valid atau sudah kedaluwarsa.")
    kdgroup = db.scalar(select(AppUser.kdgroup).where(AppUser.userid == userid))
    if kdgroup is None:
        raise HTTPException(401, "Pengguna tidak ditemukan.")
    return normalize_kdgroup(kdgroup)


# ---------------------------------------------------------------------------
# GET /api/v1/ketetapan
# ---------------------------------------------------------------------------

@router.get("", response_model=dict)
def get_ketetapan_list(
    nopol: Optional[str] = None,
    idkohir: Optional[str] = None,
    nokohir: Optional[str] = None,
    nomor_lama: Optional[str] = None,
    nama_pemilik: Optional[str] = None,
    tglpenetapan: Optional[str] = None,
    tgljatuhtempo: Optional[str] = None,
    is_match: bool = False,
    page: int = Query(1, ge=1),
    limit: int = Query(30, ge=1),
    kode_wilayah: Optional[str] = Query(None, pattern=r"^[0-9]{2}$"),
    tglproses_awal: Optional[date] = None,
    tglproses_akhir: Optional[date] = None,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
    kdgroup: str | None = Depends(_get_list_kdgroup),
):
    """
    Police sessions see assessments registered to a PNBP account.
    JR sessions see assessments registered to an SWDKLLJ account.
    Other sessions see PKB/BBN-KB assessments.
    Local sessions are restricted to their assigned region. Police sessions sort by police validation before JR validation.
    Other sessions support a two-digit legacy region code and sort by JR validation first.
    Plate and assessment date break validation ties.
    Supply a single process date to filter to that day.
    """
    if tglproses_awal and tglproses_akhir and tglproses_awal > tglproses_akhir:
        raise HTTPException(422, "tglproses_awal must be on or before tglproses_akhir.")

    result = usecase.get_list(
        nopol=nopol,
        idkohir=idkohir,
        nokohir=nokohir,
        nomor_lama=nomor_lama,
        nama_pemilik=nama_pemilik,
        tglpenetapan=tglpenetapan,
        tgljatuhtempo=tgljatuhtempo,
        is_match=is_match,
        page=page,
        limit=limit,
        kode_wilayah=kode_wilayah,
        tglproses_awal=tglproses_awal,
        tglproses_akhir=tglproses_akhir,
        kdgroup=kdgroup,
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
# GET /api/v1/ketetapan/{idpenetapan}/detail
# ---------------------------------------------------------------------------

@router.get("/{idpenetapan}/detail", response_model=dict)
def get_ketetapan_detail(
    idpenetapan: int,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
    kdgroup: str | None = Depends(_get_list_kdgroup),
):
    """
    Returns Ketetapan detail for the logged-in user's charge component.
    A record available for validation without that component has zero charge amounts.
    """
    detail = usecase.get_detail(idpenetapan=idpenetapan, kdgroup=kdgroup)
    return {
        "status": "success",
        "data": detail.dict(),
    }


@router.post("/{idpenetapan}/hitung_denda_pkb", response_model=dict)
def hitung_denda_pkb(
    idpenetapan: int,
    payload: CalculateDendaRequest,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
):
    result = usecase.calculate_denda_pkb(idpenetapan, payload)
    return {
        "status": "success",
        "data": result.dict(),
    }


@router.post("/{idpenetapan}/hitung_denda_swd", response_model=dict)
def hitung_denda_swd(
    idpenetapan: int,
    payload: CalculateDendaRequest,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
):
    result = usecase.calculate_denda_swd(idpenetapan, payload)
    return {
        "status": "success",
        "data": result.dict(),
    }

@router.post("/{idpenetapan}/hitung_denda", response_model=dict)
def hitung_denda(
    idpenetapan: int,
    payload: CalculateDendaRequest,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
    kdgroup: str | None = Depends(_get_list_kdgroup),
):
    """Calculate denda for the logged-in user's charge and return its tariff inputs."""
    return {
        "status": "success",
        "data": usecase.calculate_denda(idpenetapan, payload, kdgroup=kdgroup).model_dump(),
    }


@router.patch("/{idpenetapan}/update_denda_pkb", response_model=dict)
def update_denda_pkb(
    idpenetapan: int,
    payload: UpdateDendaRequest,
    http_request: Request,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
):
    result = usecase.update_denda_pkb(
        idpenetapan=idpenetapan,
        request=payload,
        current_user=_extract_user(http_request),
    )
    return {
        "status": "success",
        "message": "Denda PKB berhasil disimpan.",
        "data": result.dict(),
    }



# ---------------------------------------------------------------------------
# PATCH /api/v1/ketetapan/{idpenetapan}
# ---------------------------------------------------------------------------

@router.patch("/{idpenetapan}", response_model=dict)
def update_denda(
    idpenetapan: int,
    payload: UpdateDendaRequest,
    http_request: Request,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
):
    """
    Updates the fine for the assessment identified by idpenetapan and its shared kohir.
    When omitted, jmlkurangbayar is calculated from the selected assessment's balance.
    Paid assessments are rejected.
    current_user is resolved from the Authorization Bearer token.
    """
    current_user = _extract_user(http_request)
    result = usecase.update_denda(
        idpenetapan=idpenetapan,
        request=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Denda berhasil disimpan.",
        "data": result.dict(),
    }


# ---------------------------------------------------------------------------
# DELETE /api/v1/ketetapan/{idpenetapan}
# ---------------------------------------------------------------------------

@router.delete("/{idpenetapan}", response_model=dict)
def delete_ketetapan(
    idpenetapan: int,
    http_request: Request,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
):
    """
    Deletes the Ketetapan (SKP) and its associated Pendataan records so the
    workflow can restart from Pendataan. Archived snapshots are retained.
    Rejected if the SKP is already paid.
    """
    current_user = _extract_user(http_request)
    usecase.delete_ketetapan(
        idpenetapan=idpenetapan,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "SKP dan data Pendataan berhasil dihapus. Silakan lakukan Pendataan kembali.",
    }
