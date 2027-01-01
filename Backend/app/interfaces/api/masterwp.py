import json
from datetime import date
from urllib.parse import unquote

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.normalization import normalize_kdgroup
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.appuser_repository_impl import AppUserRepositoryImpl
from app.infrastructure.repositories.masterupt_repository_impl import MasterUptRepositoryImpl
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.usecases.appuser_usecase import AppUserUseCase
from app.usecases.masterupt_usecase import MasterUptUseCase
from app.usecases.masterwp_usecase import MasterWpUseCase
from app.usecases.simeri_usecase import SimeriUseCase
from app.interfaces.api.simeri import fetch_data, get_usecase as get_simeri_usecase
from app.infrastructure.orm.models import MasterKtp
from app.schemas.masterwp_schema import (
    MasterWpCreate,
    MasterWpPaginatedResponse,
    MasterWpMutasiKeluarValidasiRequest,
    MasterWpMutasiMasukCancelRequest,
    MasterWpMutasiMasukValidasiRequest,
    MasterWpMutasiMasukResponse,
    MasterWpResponse,
    MasterWpUpdate,
)
from app.schemas.transparansi_schema import (
    MasterWpObjekPajakByKabKotaResponse,
    MasterWpTotalObjekPajakResponse,
)

router = APIRouter(prefix="/api/v1/masterwp", tags=["masterwp"])
bearer_scheme = HTTPBearer(auto_error=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = MasterWpRepositoryImpl(db)
    return MasterWpUseCase(repo)


def _mask_half(value: str | None) -> str | None:
    if value is None:
        return None
    if value == "":
        return value
    visible = max(1, len(value) // 2)
    return value[:visible] + ("*" * (len(value) - visible))


def _mask_masterwp_response(master_wp):
    master_wp.namabadan = _mask_half(getattr(master_wp, "namabadan", None))
    master_wp.alamat = _mask_half(getattr(master_wp, "alamat", None))
    master_wp.norangka = _mask_half(getattr(master_wp, "norangka", None))
    master_wp.nomesin = _mask_half(getattr(master_wp, "nomesin", None))
    master_wp.nobpkb = _mask_half(getattr(master_wp, "nobpkb", None))
    masterktp = getattr(master_wp, "masterktp", None)
    if masterktp is not None and hasattr(masterktp, "nik"):
        masterktp.nik = _mask_half(masterktp.nik)


def _resolve_outbound_validator_user(
    payload: MasterWpUpdate,
    credentials: HTTPAuthorizationCredentials | None,
    db: Session,
) -> tuple[str | None, str | None]:
    validoutbyupt = payload.validoutbyupt
    validoutbypol = payload.validoutbypol
    if payload.tglvaliduptout is None and payload.tglvalidpolout is None:
        return validoutbyupt, validoutbypol

    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
    app_user = app_user_uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
    if payload.tglvaliduptout is not None:
        if kdgroup != "adminupt":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User Group tidak diizinkan")
        validoutbyupt = userid
    if payload.tglvalidpolout is not None:
        if kdgroup != "polisi":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User Group tidak diizinkan")
        validoutbypol = userid
    return validoutbyupt, validoutbypol


def _update_masterwp_record(
    idwp: int,
    payload: MasterWpUpdate,
    validoutbyupt: str | None,
    validoutbypol: str | None,
    fields_set: set[str] | None,
    uc: MasterWpUseCase,
):
    return uc.update(
        idwp,
        payload.objekbadanno,
        payload.namabadan,
        payload.insidentil,
        payload.nopollama,
        payload.kdplat,
        payload.idgroupusaha,
        payload.kodepolisi,
        payload.kodelokasi,
        payload.idbadan,
        payload.idklasifikasi,
        payload.idlokasi,
        payload.alamat,
        payload.idkabkokta,
        payload.idkecamatan,
        payload.idkelurahan,
        payload.idrw,
        payload.idrt,
        payload.telepon,
        payload.fax,
        payload.namapemilik,
        payload.idktp,
        payload.pekerjaan,
        payload.tgldaftar,
        payload.tglsah,
        payload.stblokir,
        payload.keteblokir,
        payload.tglblokir,
        payload.tglhapus,
        payload.groupblokir,
        payload.lastskp,
        payload.idjnsd,
        payload.jnskendid,
        payload.modelid,
        payload.idmerk,
        payload.merk,
        payload.tipe,
        payload.tahunbuat,
        payload.kodebbm,
        payload.bbm,
        payload.cylinder,
        payload.norangka,
        payload.nomesin,
        payload.nobpkb,
        payload.kdmilik,
        payload.kdguna,
        payload.kendke,
        payload.warna,
        payload.nostnkb,
        payload.daftarstnk,
        payload.tglcetakstnk,
        payload.tglstnk,
        payload.sdstnk,
        payload.tglskp,
        payload.awalskp,
        payload.akhirskp,
        payload.tglmutasi,
        payload.tgljualbeli,
        payload.nodaftar,
        payload.nosah1,
        payload.tglsah1,
        payload.nosah2,
        payload.tglsah2,
        payload.nosah3,
        payload.tglsah3,
        payload.nosah4,
        payload.tglsah4,
        payload.laporjual,
        payload.nikpemilik,
        payload.notelppemilik,
        payload.putih,
        payload.status,
        payload.statint,
        payload.tglvaliduptin,
        payload.validinbyupt,
        payload.tglvalidpolin,
        payload.validinbypol,
        payload.tglvaliduptout,
        validoutbyupt,
        payload.tglvalidpolout,
        validoutbypol,
        payload.updated_by,
        fields_set,
    )


@router.post("/", response_model=MasterWpResponse)
def create_masterwp(
    payload: MasterWpCreate,
    uc: MasterWpUseCase = Depends(get_usecase),
):
    normalized_objekbadanno = "".join(payload.objekbadanno.split())
    existing = uc.get_by_objekbadanno(normalized_objekbadanno)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No. Polisi sudah tersedia di database internal",
        )
    status = "1"
    return uc.create(
        normalized_objekbadanno,
        payload.namabadan,
        payload.insidentil,
        payload.nopollama,
        payload.kdplat,
        payload.idgroupusaha,
        payload.kodepolisi,
        payload.kodelokasi,
        payload.idbadan,
        payload.idklasifikasi,
        payload.idlokasi,
        payload.alamat,
        payload.idkabkokta,
        payload.idkecamatan,
        payload.idkelurahan,
        payload.idrw,
        payload.idrt,
        payload.telepon,
        payload.fax,
        payload.namapemilik,
        payload.idktp,
        payload.pekerjaan,
        payload.tgldaftar,
        payload.tglsah,
        payload.stblokir,
        payload.keteblokir,
        payload.tglblokir,
        payload.tglhapus,
        payload.groupblokir,
        payload.lastskp,
        payload.idjnsd,
        payload.jnskendid,
        payload.modelid,
        payload.idmerk,
        payload.merk,
        payload.tipe,
        payload.tahunbuat,
        payload.kodebbm,
        payload.bbm,
        payload.cylinder,
        payload.norangka,
        payload.nomesin,
        payload.nobpkb,
        payload.kdmilik,
        payload.kdguna,
        payload.kendke,
        payload.warna,
        payload.nostnkb,
        payload.daftarstnk,
        payload.tglcetakstnk,
        payload.tglstnk,
        payload.sdstnk,
        payload.tglskp,
        payload.awalskp,
        payload.akhirskp,
        payload.tglmutasi,
        payload.tgljualbeli,
        payload.nodaftar,
        payload.nosah1,
        payload.tglsah1,
        payload.nosah2,
        payload.tglsah2,
        payload.nosah3,
        payload.tglsah3,
        payload.nosah4,
        payload.tglsah4,
        payload.laporjual,
        payload.nikpemilik,
        payload.notelppemilik,
        payload.putih,
        status,
        payload.statint,
        payload.tglvaliduptin,
        payload.validinbyupt,
        payload.tglvalidpolin,
        payload.validinbypol,
        payload.tglvaliduptout,
        payload.validoutbyupt,
        payload.tglvalidpolout,
        payload.validoutbypol,
        payload.created_by,
        payload.updated_by,
    )


@router.get("/", response_model=MasterWpPaginatedResponse)
def get_masterwps(
    nopollama: str | None = None,
    namabadan: str | None = None,
    nikpemilik: str | None = None,
    alamat: str | None = None,
    kelurahan: str | None = None,
    kecamatan: str | None = None,
    nmkabkota: str | None = None,
    objekbadanno: str | None = Query(None, alias="objekbadanno"),
    nostnkb: str | None = None,
    nobpkb: str | None = None,
    tgljualbeli: date | None = None,
    tgldaftar: date | None = None,
    norangka: str | None = None,
    nomesin: str | None = None,
    warna: str | None = None,
    stblokir: str | None = None,
    groupblokir: str | None = None,
    is_match: bool = False,
    is_local: bool = False,
    is_mutasi_keluar: bool = False,
    is_mutasi_masuk: bool = False,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if objekbadanno is not None:
        objekbadanno = "".join(objekbadanno.split())
    bypass_status_filter = is_mutasi_keluar or is_mutasi_masuk

    filters = {
        "nopollama": nopollama,
        "namabadan": namabadan,
        "nikpemilik": nikpemilik,
        "alamat": alamat,
        "nmkabkota": nmkabkota,
        "kelurahan": kelurahan,
        "kecamatan": kecamatan,
        "objekbadanno": objekbadanno,
        "nostnkb": nostnkb,
        "nobpkb": nobpkb,
        "tgljualbeli": tgljualbeli,
        "tgldaftar": tgldaftar,
        "norangka": norangka,
        "nomesin": nomesin,
        "warna": warna,
        "stblokir": stblokir,
        "groupblokir": groupblokir,
        "status": None if bypass_status_filter else "1",
        "is_match": is_match,
        "is_mutasi_keluar": is_mutasi_keluar,
        "is_mutasi_masuk": is_mutasi_masuk,
    }
    
    if is_local:
        if credentials is None or not credentials.credentials:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
        userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
        if userid is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
        app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
        app_user = app_user_uc.get_by_id(userid)
        if not app_user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        if not app_user.idupt:
            return {"total": 0, "page": page, "limit": limit, "data": []}
        master_upt_uc = MasterUptUseCase(MasterUptRepositoryImpl(db))
        master_upt = master_upt_uc.get_by_id(app_user.idupt)
        if not master_upt or master_upt.idkabkota is None:
            return {"total": 0, "page": page, "limit": limit, "data": []}
        filters["idkabkokta"] = master_upt.idkabkota
    total = uc.count_with_filters(filters=filters)
    master_wps = uc.get_all(filters=filters, page=page, limit=limit)
    is_logged_in = False
    if credentials is not None and credentials.credentials:
        userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
        if userid is not None:
            app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
            app_user = app_user_uc.get_by_id(userid)
            if app_user:
                is_logged_in = True
    if not is_logged_in:
        for master_wp in master_wps:
            _mask_masterwp_response(master_wp)
    return {"total": total, "page": page, "limit": limit, "data": master_wps}


@router.get("/public", response_model=MasterWpPaginatedResponse)
def get_masterwps_public(
    objekbadanno: str = Query(..., alias="objekbadanno"),
    is_match: bool = False,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    normalized_objekbadanno = "".join(objekbadanno.split())
    filters = {
        "nopollama": None,
        "namabadan": None,
        "nikpemilik": None,
        "alamat": None,
        "nmkabkota": None,
        "kelurahan": None,
        "kecamatan": None,
        "objekbadanno": normalized_objekbadanno,
        "nostnkb": None,
        "nobpkb": None,
        "tgljualbeli": None,
        "tgldaftar": None,
        "norangka": None,
        "nomesin": None,
        "warna": None,
        "stblokir": None,
        "groupblokir": None,
        "status": "1",
        "is_match": is_match,
        "is_mutasi_keluar": False,
        "is_mutasi_masuk": False,
    }
    total = uc.count_with_filters(filters=filters)
    master_wps = uc.get_all(filters=filters, page=page, limit=limit)
    idktp_values = {master_wp.idktp for master_wp in master_wps if master_wp.idktp is not None}
    nik_by_idktp = {}
    if idktp_values:
        rows = db.query(MasterKtp.idktp, MasterKtp.nik).filter(MasterKtp.idktp.in_(idktp_values)).all()
        nik_by_idktp = {idktp: nik for idktp, nik in rows}
    for master_wp in master_wps:
        setattr(master_wp, "nik", nik_by_idktp.get(master_wp.idktp))
        _mask_masterwp_response(master_wp)
    return {"total": total, "page": page, "limit": limit, "data": master_wps}


@router.get("/transparansi/total", response_model=MasterWpTotalObjekPajakResponse)
def get_total_objek_pajak(
    idprovinsi: int | None = None,
    uc: MasterWpUseCase = Depends(get_usecase),
):
    total = uc.count_total(idprovinsi=idprovinsi)
    return {"total_objek_pajak": total}


@router.get(
    "/transparansi/by-kabkota",
    response_model=list[MasterWpObjekPajakByKabKotaResponse],
)
def get_objek_pajak_by_kabkota(
    idprovinsi: int | None = None,
    uc: MasterWpUseCase = Depends(get_usecase),
):
    rows = uc.count_by_kabkota(idprovinsi=idprovinsi)
    return [{"idkabkota": idkabkota, "objek_pajak": objek_pajak} for idkabkota, objek_pajak in rows]


@router.get("/mutasikeluar", response_model=list[MasterWpResponse])
def get_masterwp_mutasikeluar(
    objekbadanno: str = Query(..., alias="objekbadanno"),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
    app_user = app_user_uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
    if kdgroup not in {"adminupt", "polisi"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    normalized_objekbadanno = "".join(objekbadanno.split())

    filters = {
        "objekbadanno": normalized_objekbadanno,
        "is_match": True,
        "is_not_blokir": True,
    }

    if kdgroup == "polisi":
        filters["tglvaliduptout_not_null"] = True
    
    return uc.get_all(filters=filters, page=1, limit=None)


@router.post("/mutasikeluar/validasi", response_model=MasterWpResponse)
def validate_masterwp_mutasikeluar(
    payload: MasterWpMutasiKeluarValidasiRequest,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
    app_user = app_user_uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
    if kdgroup not in {"adminupt", "polisi"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    normalized_objekbadanno = "".join(payload.objekbadanno.split())
    master_wp = uc.get_by_objekbadanno(normalized_objekbadanno)
    if not master_wp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")
    
    if master_wp.stblokir is not None and master_wp.stblokir == "1":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Kendaraan diblokir")

    if master_wp.tglvaliduptout is None and master_wp.tglvalidpolout is None:
        if kdgroup != "adminupt":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
        master_wp = uc.update_validation_dates(
            idwp=master_wp.idwp,
            tglvaliduptout=payload.tglvalidasi,
            validoutbyupt=userid,
        )
    elif master_wp.tglvaliduptout is not None and master_wp.tglvalidpolout is None:
        if kdgroup == "adminupt":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Already validated")
        if kdgroup != "polisi":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
        master_wp = uc.update_validation_dates(
            idwp=master_wp.idwp,
            tglvalidpolout=payload.tglvalidasi,
            validoutbypol=userid,
        )
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Already validated")

    if not master_wp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")
    return master_wp

@router.get("/mutasimasuk", response_model=list[MasterWpMutasiMasukResponse])
def get_masterwp_mutasimasuk(
    objekbadanno: str = Query(..., alias="objekbadanno"),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
    simeri_uc: SimeriUseCase = Depends(get_simeri_usecase),
):
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
    app_user = app_user_uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
    if kdgroup != "polisi":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    decoded = unquote(objekbadanno)
    nopol = decoded.strip().split()

    normalized_objekbadanno = "".join(nopol)
    filters = {
        "objekbadanno": normalized_objekbadanno,
        "is_match": True,
    }

    masterwp_list = uc.get_all(filters=filters, page=1, limit=None)
    
    if masterwp_list:
        for master_wp in masterwp_list:
            tglvalidpolout = getattr(master_wp, "tglvalidpolout", None)
            if tglvalidpolout is None or tglvalidpolout == "":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Data tidak valid untuk mutasi masuk",
                )
            
    if not masterwp_list:
        # import simeri fetch data
        mapped = fetch_data(objekbadanno, False, "", simeri_uc)
        masterwp_list = mapped.get("data") if isinstance(mapped, dict) else mapped
        if masterwp_list is None:
            masterwp_list = []
    
    return masterwp_list


@router.post("/mutasimasuk/validasi", response_model=MasterWpResponse)
def validate_masterwp_mutasimasuk(
    payload: MasterWpMutasiMasukValidasiRequest,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
    app_user = app_user_uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
    if kdgroup != "polisi":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    normalized_objekbadanno = "".join(payload.objekbadanno.split())
    master_wp = uc.get_by_objekbadanno(normalized_objekbadanno)
    if not master_wp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")
    if kdgroup != "polisi":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    if master_wp.tglvalidpolin is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Already validated")
    master_wp = uc.update_validation_dates(
        idwp=master_wp.idwp,
        tglvalidpolin=payload.tglvalidasi,
        validinbypol=userid,
    )
    
    if not master_wp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")
    return master_wp

@router.post("/mutasimasuk/cancel", response_model=MasterWpResponse)
def cancel_masterwp_mutasimasuk(
    payload: MasterWpMutasiMasukCancelRequest,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
    app_user = app_user_uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
    if kdgroup != "polisi":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    normalized_objekbadanno = "".join(payload.objekbadanno.split())
    master_wp = uc.get_by_objekbadanno(normalized_objekbadanno)
    if not master_wp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")
    if master_wp.tglvalidpolin is None or master_wp.validinbypol is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not validated")

    old_objekbadanno = "".join(master_wp.nopollama.split()) if master_wp.nopollama else None
    if old_objekbadanno:
        if uc.has_inactive_by_objekbadanno(old_objekbadanno):
            is_deleted = uc.delete(master_wp.idwp)
            if not is_deleted:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")

            uc.activate_by_objekbadanno_with_inactive_status(
                objekbadanno=old_objekbadanno,
                updated_by=userid,
            )
            reactivated_master_wp = uc.get_by_objekbadanno(old_objekbadanno)
            if not reactivated_master_wp:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")
            reactivated_master_wp = uc.clear_mutasi_masuk_validation(idwp=reactivated_master_wp.idwp)
            return reactivated_master_wp

    deleted_master_wp = master_wp
    is_deleted = uc.delete(master_wp.idwp)
    if not is_deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")
    return deleted_master_wp

@router.get("/{idwp}", response_model=MasterWpResponse)
def get_masterwp(idwp: int, uc: MasterWpUseCase = Depends(get_usecase)):
    master_wp = uc.get_by_id(idwp)
    if not master_wp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterWp not found",
        )
    return master_wp


@router.put("/{idwp}", response_model=MasterWpResponse)
def update_masterwp(
    idwp: int,
    payload: MasterWpUpdate,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    fields_set = getattr(payload, "model_fields_set", getattr(payload, "__fields_set__", set()))
    validoutbyupt, validoutbypol = _resolve_outbound_validator_user(payload, credentials, db)
    master_wp = _update_masterwp_record(
        idwp=idwp,
        payload=payload,
        validoutbyupt=validoutbyupt,
        validoutbypol=validoutbypol,
        fields_set=fields_set,
        uc=uc,
    )
    if not master_wp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterWp not found",
        )
    return master_wp


@router.patch("/{idwp}", response_model=MasterWpResponse)
def patch_masterwp(
    idwp: int,
    payload: MasterWpUpdate,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    validoutbyupt, validoutbypol = _resolve_outbound_validator_user(payload, credentials, db)
    master_wp = _update_masterwp_record(
        idwp=idwp,
        payload=payload,
        validoutbyupt=validoutbyupt,
        validoutbypol=validoutbypol,
        fields_set=set(),
        uc=uc,
    )
    if not master_wp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterWp not found",
        )
    return master_wp


@router.delete("/{idwp}")
def delete_masterwp(idwp: int, uc: MasterWpUseCase = Depends(get_usecase)):
    deleted = uc.delete(idwp)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterWp not found",
        )
    return {"message": "Deleted"}

@router.put("/mutasi/{idwp}", response_model=MasterWpResponse)
def update_masterwp_mutasi(
    idwp: int,
    payload: MasterWpUpdate,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    fields_set = getattr(payload, "model_fields_set", getattr(payload, "__fields_set__", set()))
    existing_master_wp = uc.get_by_id(idwp)
    if not existing_master_wp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterWp not found",
        )
    if existing_master_wp.stblokir is not None and existing_master_wp.stblokir == "1":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Gagal mutasi. Status kendaraan di blokir",
        )
    if existing_master_wp.akhirskp is not None and existing_master_wp.akhirskp < date.today():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Gagal mutasi. Kendaraan masih memiliki tunggakan",
        )
    validoutbyupt = payload.validoutbyupt
    validoutbypol = payload.validoutbypol
    if payload.tglvaliduptout is not None or payload.tglvalidpolout is not None:
        if credentials is None or not credentials.credentials:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
        userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
        if userid is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
        app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
        app_user = app_user_uc.get_by_id(userid)
        if not app_user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
        if payload.tglvaliduptout is not None:
            if kdgroup != "adminupt":
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User Group tidak diizinkan")
            validoutbyupt = userid
        if payload.tglvalidpolout is not None:
            if kdgroup != "polisi":
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User Group tidak diizinkan")
            validoutbypol = userid
    master_wp = uc.update(
        idwp,
        payload.objekbadanno,
        payload.namabadan,
        payload.insidentil,
        payload.nopollama,
        payload.kdplat,
        payload.idgroupusaha,
        payload.kodepolisi,
        payload.kodelokasi,
        payload.idbadan,
        payload.idklasifikasi,
        payload.idlokasi,
        payload.alamat,
        payload.idkabkokta,
        payload.idkecamatan,
        payload.idkelurahan,
        payload.idrw,
        payload.idrt,
        payload.telepon,
        payload.fax,
        payload.namapemilik,
        payload.idktp,
        payload.pekerjaan,
        payload.tgldaftar,
        payload.tglsah,
        payload.stblokir,
        payload.keteblokir,
        payload.tglblokir,
        payload.tglhapus,
        payload.groupblokir,
        payload.lastskp,
        payload.idjnsd,
        payload.jnskendid,
        payload.modelid,
        payload.idmerk,
        payload.merk,
        payload.tipe,
        payload.tahunbuat,
        payload.kodebbm,
        payload.bbm,
        payload.cylinder,
        payload.norangka,
        payload.nomesin,
        payload.nobpkb,
        payload.kdmilik,
        payload.kdguna,
        payload.kendke,
        payload.warna,
        payload.nostnkb,
        payload.daftarstnk,
        payload.tglcetakstnk,
        payload.tglstnk,
        payload.sdstnk,
        payload.tglskp,
        payload.awalskp,
        payload.akhirskp,
        payload.tglmutasi,
        payload.tgljualbeli,
        payload.nodaftar,
        payload.nosah1,
        payload.tglsah1,
        payload.nosah2,
        payload.tglsah2,
        payload.nosah3,
        payload.tglsah3,
        payload.nosah4,
        payload.tglsah4,
        payload.laporjual,
        payload.nikpemilik,
        payload.notelppemilik,
        payload.putih,
        payload.status,
        payload.statint,
        payload.tglvaliduptin,
        payload.validinbyupt,
        payload.tglvalidpolin,
        payload.validinbypol,
        payload.tglvaliduptout,
        validoutbyupt,
        payload.tglvalidpolout,
        validoutbypol,
        payload.updated_by,
        fields_set,
    )
    if not master_wp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterWp not found",
        )
    return master_wp

@router.post("/mutasi", response_model=MasterWpResponse)
def create_masterwp_mutasi(
    payload: MasterWpCreate,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if credentials is None or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    userid = APPUSER_SESSIONS.get_userid(credentials.credentials)
    if userid is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    app_user_uc = AppUserUseCase(AppUserRepositoryImpl(db))
    app_user = app_user_uc.get_by_id(userid)
    if not app_user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
    if kdgroup != "polisi":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    if payload.tglvalidpolin is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="tglvalidpolin is required",
        )

    normalized_objekbadanno = "".join(payload.objekbadanno.split())
    nopollama = "".join(payload.nopollama.split()) if payload.nopollama is not None else None
    if nopollama:
        existing_old_data = uc.get_by_objekbadanno(nopollama)
        if existing_old_data:
            uc.deactivate_by_objekbadanno(objekbadanno=nopollama, updated_by=userid)
    validinbypol = userid
    status = "1"
    return uc.create(
        normalized_objekbadanno,
        payload.namabadan,
        payload.insidentil,
        nopollama,
        payload.kdplat,
        payload.idgroupusaha,
        payload.kodepolisi,
        payload.kodelokasi,
        payload.idbadan,
        payload.idklasifikasi,
        payload.idlokasi,
        payload.alamat,
        payload.idkabkokta,
        payload.idkecamatan,
        payload.idkelurahan,
        payload.idrw,
        payload.idrt,
        payload.telepon,
        payload.fax,
        payload.namapemilik,
        payload.idktp,
        payload.pekerjaan,
        payload.tgldaftar,
        payload.tglsah,
        payload.stblokir,
        payload.keteblokir,
        payload.tglblokir,
        payload.tglhapus,
        payload.groupblokir,
        payload.lastskp,
        payload.idjnsd,
        payload.jnskendid,
        payload.modelid,
        payload.idmerk,
        payload.merk,
        payload.tipe,
        payload.tahunbuat,
        payload.kodebbm,
        payload.bbm,
        payload.cylinder,
        payload.norangka,
        payload.nomesin,
        payload.nobpkb,
        payload.kdmilik,
        payload.kdguna,
        payload.kendke,
        payload.warna,
        payload.nostnkb,
        payload.daftarstnk,
        payload.tglcetakstnk,
        payload.tglstnk,
        payload.sdstnk,
        payload.tglskp,
        payload.awalskp,
        payload.akhirskp,
        payload.tglmutasi,
        payload.tgljualbeli,
        payload.nodaftar,
        payload.nosah1,
        payload.tglsah1,
        payload.nosah2,
        payload.tglsah2,
        payload.nosah3,
        payload.tglsah3,
        payload.nosah4,
        payload.tglsah4,
        payload.laporjual,
        payload.nikpemilik,
        payload.notelppemilik,
        payload.putih,
        status,
        payload.statint,
        payload.tglvaliduptin,
        payload.validinbyupt,
        payload.tglvalidpolin,
        validinbypol,
        payload.tglvaliduptout,
        payload.validoutbyupt,
        payload.tglvalidpolout,
        payload.validoutbypol,
        payload.created_by,
        payload.updated_by,
    )
