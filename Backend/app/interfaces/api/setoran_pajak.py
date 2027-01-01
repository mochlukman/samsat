from typing import Literal, Annotated, Optional

from fastapi import APIRouter, Depends, Request, HTTPException, Query

from sqlalchemy import text

from app.core.database import SessionLocal
from app.core.setoran_policy import WRITERS, editable, locked
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import region_for
from app.infrastructure.orm.models import AppGroupUser, TransSts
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


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def require_unit(request: Request, user=Depends(get_current_appuser), db=Depends(get_db)):
    unit = region_for(user, "idupt")
    role = user.kdgroup.strip().lower()
    if role == "bapenda":
        children = db.scalars(text(
            "SELECT DISTINCT idupt FROM vw_bend WHERE uptidkoord = :unit AND idupt IS NOT NULL"
        ), {"unit": unit})
        unit = tuple(sorted({unit, *children}))
    request.state.unit = unit
    request.state.userid = user.userid
    request.state.role = role
    if "idsts" in request.path_params:
        try:
            identifier = int(request.path_params["idsts"])
        except ValueError:
            raise HTTPException(422, "ID setoran tidak valid.")
        query = db.query(TransSts).filter(TransSts.idsts == identifier)
        if unit is not None:
            query = query.filter(TransSts.idupt.in_(unit if isinstance(unit, tuple) else [unit]))
        header = query.with_for_update(read=request.method == "GET").first()
        if header is None:
            raise HTTPException(404, "Setoran tidak ditemukan.")
        if request.url.path.rstrip("/").endswith("/available-payments") and not editable(header):
            raise HTTPException(409, "Setoran tidak dapat menerima pembayaran.")
        request.state.header = header


def _actions(request, db):
    role = request.state.role
    group = db.get(AppGroupUser, role)
    return {
        method for method, flag in (("POST", "stinsert"), ("PUT", "stupdate"), ("DELETE", "stdelete"))
        if getattr(group, flag, None) == "Y" and role in WRITERS[method]
    }


router = APIRouter(prefix="/api/v1/setoran-pajak", tags=["Setoran Pajak"],
                   dependencies=[Depends(require_unit)])


def get_usecase(db=Depends(get_db)):
    return SetoranPajakUsecase(SetoranPajakRepositoryImpl(db))


def _check_header(unit, payload):
    if unit is None:
        return
    if payload.idupt is not None and payload.idupt not in (unit if isinstance(unit, tuple) else (unit,)):
        raise HTTPException(403, "UPT setoran tidak sesuai.")


def _extract_user(http_request: Request) -> str:
    return http_request.state.userid


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak
# ---------------------------------------------------------------------------

@router.get("", response_model=dict)
def get_setoran_pajak_list(
    http_request: Request,
    tahun: Optional[int] = None,
    idupt: Optional[int] = None,
    nosts: Optional[str] = None,
    penyetor: Optional[str] = None,
    tglsts: Optional[str] = None,
    kdrek: Optional[str] = None,
    is_match: bool = False,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=200)] = 10,
    sort_by: Optional[str] = None,
    sort_dir: Optional[str] = None,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns the paginated list of STS records for the Setoran Pajak table.
    Supports search by nosts, penyetor, tglsts, kdrek with exact/partial match.
    """
    current_user = _extract_user(http_request)
    result = usecase.get_list(
        tahun=tahun,
        session_unit=http_request.state.unit,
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
    db = usecase.repository.db
    actions = _actions(http_request, db)
    headers = {h.idsts: h for h in db.query(TransSts).filter(
        TransSts.idsts.in_([item.idsts for item in result.data])
    )} if result.data else {}
    items = []
    for item in result.data:
        header = headers.get(item.idsts)
        items.append({
            **item.model_dump(),
            "can_edit": "PUT" in actions and header is not None and editable(header),
            "can_delete": "DELETE" in actions and header is not None and not locked(header),
        })
    return {
        "status": "success",
        "data": {
            "total": result.total,
            "page": result.page,
            "limit": result.limit,
            "items": items,
            "can_create": "POST" in actions,
            "allowed_units": http_request.state.unit,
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
    _check_header(http_request.state.unit, payload)
    result = usecase.create_sts(
        request=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Data STS berhasil disimpan.",
        "data": result.model_dump(),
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
    _check_header(http_request.state.unit, payload)
    result = usecase.update_sts(
        idsts=idsts,
        request=payload,
        current_user=current_user,
    )
    return {
        "status": "success",
        "message": "Data STS berhasil diperbarui.",
        "data": result.model_dump(),
    }


# ---------------------------------------------------------------------------
# DELETE /api/v1/setoran-pajak/{idsts}
# ---------------------------------------------------------------------------

@router.delete("/{idsts}", response_model=dict)
def delete_setoran_pajak(
    idsts: int,
    http_request: Request,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Deletes an STS record and all associated detail records.
    Releases linked payments unless an NTPD has been issued.
    """
    usecase.delete_sts(idsts=idsts, current_user=_extract_user(http_request))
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
    result = usecase.get_bendahara_list(http_request.state.unit)
    return {
        "status": "success",
        "data": [item.model_dump() for item in result],
    }


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak/pegawai
# ---------------------------------------------------------------------------

@router.get("/pegawai", response_model=dict)
def get_pegawai_list(
    http_request: Request,
    idupt: Optional[int] = Query(None, gt=0),
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns list of pegawai from the same UPT as the current user,
    used for selecting the signer on the print output.
    """
    scope = http_request.state.unit
    if scope is not None and idupt is not None and idupt not in (scope if isinstance(scope, tuple) else [scope]):
        raise HTTPException(403, "UPT pegawai tidak sesuai.")
    result = usecase.get_pegawai_list(idupt or scope)
    return {
        "status": "success",
        "data": [item.model_dump() for item in result],
    }


# ---------------------------------------------------------------------------
# GET /api/v1/setoran-pajak/{idsts}/detail
# ---------------------------------------------------------------------------

@router.get("/{idsts}/detail", response_model=dict)
def get_setoran_pajak_detail(
    idsts: int,
    http_request: Request,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns the STS header information and all associated detail records,
    with individual STS lines in rekap and payment breakdowns in details.
    """
    result = usecase.get_detail(idsts=idsts)
    actions = _actions(http_request, usecase.repository.db)
    allowed = editable(http_request.state.header)
    return {
        "status": "success",
        "data": {
            **result.model_dump(),
            "can_add_detail": allowed and "POST" in actions,
            "can_edit": allowed and "PUT" in actions,
        },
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
        "data": [item.model_dump() for item in result],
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
        "data": result.model_dump(),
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
    user_signature_id: Optional[int] = Query(None, gt=0),
    format: Literal["sts", "rekap", "rinci"] = "sts",
    is_add_an: bool = False,
    usecase: SetoranPajakUsecase = Depends(get_usecase),
):
    """
    Returns all data needed to generate the STS print output (STS, Rekap, Rinci).
    """
    result = usecase.get_cetak_data(
        idsts=idsts,
        format=format,
        is_add_an=is_add_an,
        user_signature_id=user_signature_id,
    )
    return {
        "status": "success",
        "data": result.model_dump(),
    }
