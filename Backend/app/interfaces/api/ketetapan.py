from typing import Optional

from fastapi import APIRouter, Depends, Request

from app.core.database import SessionLocal
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.ketetapan_repository_impl import (
    KetetapanRepositoryImpl,
)
from app.schemas.ketetapan_schema import UpdateDendaRequest
from app.usecases.ketetapan_usecase import KetetapanUsecase

router = APIRouter(prefix="/api/v1/ketetapan", tags=["Ketetapan Transaksi"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_ketetapan_usecase(db=Depends(get_db)) -> KetetapanUsecase:
    repository = KetetapanRepositoryImpl(db)
    return KetetapanUsecase(repository)


def _extract_user(http_request: Request) -> str:
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    return APPUSER_SESSIONS.get_userid(token) or "sysadmin"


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
    page: int = 1,
    limit: int = 10,
    usecase: KetetapanUsecase = Depends(get_ketetapan_usecase),
):
    """
    Returns the paginated list of Ketetapan records (SKP that have been
    finalized in Penetapan and are awaiting JR denda input).
    Supports multi-field filtering and partial/exact matching.
    """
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
):
    """
    Returns the full detail of a single Ketetapan record, used to
    pre-fill the Edit Denda form.
    """
    detail = usecase.get_detail(idpenetapan=idpenetapan)
    return {
        "status": "success",
        "data": detail.dict(),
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
    Updates the denda (SWDLLJ fine) for a Ketetapan record.
    Only callable by JR role. Rejected if the SKP is already paid.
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
    Deletes the Ketetapan (SKP) record and reverts the associated
    Pendataan status back to 'Terdata' (1) so the vehicle can be
    reprocessed from Penetapan.
    Rejected if the SKP is already paid.
    """
    current_user = _extract_user(http_request)
    usecase.delete_ketetapan(
        idpenetapan=idpenetapan,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "SKP berhasil dihapus. Kendaraan dikembalikan ke status Pendataan.",
    }
