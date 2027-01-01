from typing import Literal
import json
import re
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.access_policy import plate
from app.infrastructure.orm.models import AppOtor
from app.core.vehicle_policy import (
    EDITORS, PROTECTED, can_read_master_across_regions, check_area, validate_vehicle, validate_location,
)
from app.usecases.vehicle_actions import save_vehicle_action, save_stnk, vehicle_changes
from app.schemas.masterwp_schema import VehicleBlock, StnkEndorsement, StnkRegistration
from app.core.database import SessionLocal
from app.core.normalization import normalize_kdgroup
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.appuser_repository_impl import AppUserRepositoryImpl
from app.infrastructure.repositories.masterupt_repository_impl import MasterUptRepositoryImpl
from app.infrastructure.repositories.public_bill import public_bill
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.infrastructure.repositories.masterwpdata_repository_impl import MasterWpDataRepositoryImpl
from app.usecases.appuser_usecase import AppUserUseCase
from app.usecases.masterupt_usecase import MasterUptUseCase
from app.usecases.masterwp_usecase import MasterWpUseCase
from app.usecases.mutasi_masuk import MutasiMasuk, normalize_nopol
from app.usecases.simeri_usecase import SimeriUseCase
from app.domain.entities.appuser import AppUserRead
from app.domain.entities.masterwp import MasterWp
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.simeri import get_usecase as get_simeri_usecase
from app.schemas.masterwp_schema import (
    MasterWpCreate,
    MasterWpPaginatedResponse,
    MasterWpMutasiMasukPaginatedResponse,
    MasterWpMutasiKeluarDetail,
    MutasiKeluarDestination,
    MasterWpMutasiKeluarResponse,
    MasterWpMutasiKeluarValidasiRequest,
    MasterWpMutasiMasukCancelRequest,
    MasterWpMutasiMasukValidasiRequest,
    MasterWpMutasiMasukDetail,
    MasterWpMutasiMasukListResponse,
    MasterWpResponse,
    MasterWpUpdate,
)
from app.schemas.transparansi_schema import (
    MasterWpObjekPajakByKabKotaResponse,
    MasterWpTotalObjekPajakResponse,
)

from app.core.exceptions import AccessDeniedError, NotFoundError, UnprocessableEntityError

from app.interfaces.api.masterwp_nopol import router as nopol_router

router = APIRouter(prefix="/api/v1/masterwp", tags=["masterwp"])
router.include_router(nopol_router)
bearer_scheme = HTTPBearer(auto_error=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)):
    repo = MasterWpRepositoryImpl(db)
    masterwpdata_repo = MasterWpDataRepositoryImpl(db)
    return MasterWpUseCase(repo, masterwpdata_repository=masterwpdata_repo)


def _save_masterwp_update(
    payload: MasterWpUpdate,
    user: AppUserRead,
    db: Session,
    uc: MasterWpUseCase,
    wp: MasterWp,
):
    change_prefix = None
    if payload.perubahan:
        if normalize_kdgroup(user.kdgroup) not in EDITORS | {"administrator"}:
            raise AccessDeniedError()
        if payload.tglvaliduptout or payload.tglvalidpolout or not (wp.jnskendid or "").strip():
            raise HTTPException(422, "Perubahan hanya untuk edit kendaraan yang sudah terdaftar.")
        option = vehicle_changes(db).get(payload.perubahan)
        if not option:
            raise HTTPException(422, "Jenis perubahan tidak tersedia.")
        change_prefix = option[1]
    # Older clients submit the entire vehicle when approving. Only persist the
    # approval, regardless of any other fields supplied with it.
    if payload.tglvaliduptout is not None:
        if normalize_kdgroup(user.kdgroup) != "adminupt" or payload.tglvalidpolout is not None:
            raise AccessDeniedError()
        return uc.save_mutasi_keluar_upt(wp.idwp, _mutasi_keluar_area(user, db), user.userid, cancel=False)

    fields = payload.model_fields_set
    if ("idklasifikasi" in fields and "00" in (wp.idklasifikasi, payload.idklasifikasi)
            and payload.idklasifikasi != wp.idklasifikasi):
        raise AccessDeniedError("Gunakan menu Mutasi Keluar untuk mengubah validasi UPT.")
    for key in ("tglvaliduptout", "validoutbyupt"):
        if key in fields and getattr(payload, key) != getattr(wp, key):
            raise AccessDeniedError("Gunakan menu Mutasi Keluar untuk mengubah validasi UPT.")

    validoutbypol = payload.validoutbypol
    if payload.tglvalidpolout is not None:
        if normalize_kdgroup(user.kdgroup) not in ("polisi", "adminpol"):
            raise AccessDeniedError()
        return uc.save_police_mutasi(
            wp.idwp, _mutasi_keluar_area(user, db), user.userid, payload.tglvalidpolout,
            idkabkota=payload.idkabkokta, idkabkotaall=payload.idkabkotaall,
            idkecamatan=payload.idkecamatan, idkelurahan=payload.idkelurahan,
            namapemilik=payload.namapemilik, alamat=payload.alamat,
        )
    elif any(
        key in fields and getattr(payload, key) != getattr(wp, key)
        for key in ("tglvalidpolout", "validoutbypol")
    ):
        raise AccessDeniedError("Validasi Kepolisian tidak dapat diubah melalui formulir ini.")
    check_area(user, wp.idkabkokta)
    changes = payload.model_dump(exclude_unset=True)
    if any(changes[key] != getattr(wp, key, None) for key in PROTECTED & fields):
        raise AccessDeniedError("Gunakan proses khusus untuk perubahan status, nopol atau wilayah.")
    if wp.tglhapus or wp.status == "0":
        raise HTTPException(409, "Kendaraan tidak aktif.")
    if fields & {"tglstnk", "sdstnk"}:
        for key in ("tglstnk", "sdstnk"):
            changes.setdefault(key, getattr(wp, key))
    validate_vehicle(changes, full=False)
    if fields & {"idkecamatan", "idkelurahan"}:
        validate_location(uc.repository, wp.idkabkokta, changes.get("idkecamatan", wp.idkecamatan),
                          changes.get("idkelurahan", wp.idkelurahan))
    payload.updated_by = user.userid
    return _update_masterwp_record(wp.idwp, payload, payload.validoutbyupt, validoutbypol, fields, uc, change_prefix)


def _update_masterwp_record(
    idwp: int,
    payload: MasterWpUpdate,
    validoutbyupt: str | None,
    validoutbypol: str | None,
    fields_set: set[str] | None,
    uc: MasterWpUseCase,
    change_prefix: str | None,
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
        change_prefix=change_prefix,
    )


@router.patch("/stnk/{idwp}", response_model=MasterWpResponse)
def register_stnk(idwp: int, payload: StnkRegistration, user=Depends(get_current_appuser), db=Depends(get_db)):
    return save_stnk(MasterWpRepositoryImpl(db), user, idwp, payload)


@router.patch("/pengesahan/{idwp}", response_model=MasterWpResponse)
def endorse_stnk(idwp: int, payload: StnkEndorsement, user=Depends(get_current_appuser), db=Depends(get_db)):
    return save_stnk(MasterWpRepositoryImpl(db), user, idwp, payload)


@router.patch("/blokir/{idwp}", response_model=MasterWpResponse)
def block_vehicle(idwp: int, payload: VehicleBlock, user=Depends(get_current_appuser), db=Depends(get_db)):
    return save_vehicle_action(MasterWpRepositoryImpl(db), user, idwp, block=payload)


@router.patch("/hapus/{idwp}", response_model=MasterWpResponse)
def remove_vehicle(idwp: int, user=Depends(get_current_appuser), db=Depends(get_db)):
    return save_vehicle_action(MasterWpRepositoryImpl(db), user, idwp, delete=True)


def prepare_creation(payload, userid, *, incoming=False, migration=False):
    data = payload.model_dump()
    allowed = {"objekbadanno", "kodepolisi", "kodelokasi", "idkabkokta", "insidentil", "status"}
    if migration:
        allowed.add("nopollama")
    if incoming:
        allowed.update({"tglvalidpolin", "nopollama", "validinbypol"})
    for key in PROTECTED - allowed:
        if data.get(key) not in (None, "", "0"):
            raise AccessDeniedError("Status dan validasi harus diisi melalui proses khusus.")
        if key in data:
            setattr(payload, key, None)
    validate_vehicle(data)
    payload.created_by = payload.updated_by = userid
    payload.stblokir = "0"


@router.post("/migrasi", response_model=MasterWpResponse)
def migrate_vehicle(payload: MasterWpCreate, user=Depends(get_current_appuser), uc=Depends(get_usecase)):
    if payload.nopollama:
        payload.nopollama = plate(payload.nopollama)
        if payload.nopollama == plate(payload.objekbadanno) or uc.get_by_objekbadanno(payload.nopollama):
            raise HTTPException(409, "Nopol lama sudah terdaftar atau sama dengan nopol baru.")
    return _create_vehicle(payload, user, uc, migration=True)


@router.post("/", response_model=MasterWpResponse)
def create_masterwp(
    payload: MasterWpCreate,
    current_user: AppUserRead = Depends(get_current_appuser),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    return _create_vehicle(payload, current_user, uc)


def registration_history(new_plate: str, old_plate: str | None) -> str | None:
    if not old_plate or not old_plate.strip():
        return "new"
    # The destination plate supplies the local prefix for this installation.
    old_prefix = re.split(r"\d", plate(old_plate), maxsplit=1)[0]
    local_prefix = re.split(r"\d", new_plate, maxsplit=1)[0]
    return "ms2" if old_prefix != local_prefix else None


def _create_vehicle(payload, current_user, uc, *, migration=False):
    check_area(current_user, payload.idkabkokta)
    prepare_creation(payload, current_user.userid, migration=migration)
    validate_location(uc.repository, payload.idkabkokta, payload.idkecamatan, payload.idkelurahan)
    normalized_objekbadanno = plate(payload.objekbadanno)
    existing = uc.get_by_objekbadanno(normalized_objekbadanno)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No. Polisi sudah tersedia di database internal",
        )
    master_wp_status = "1"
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
        master_wp_status,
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
        userupdhist=current_user.userid,
        kdhist=registration_history(normalized_objekbadanno, payload.nopollama) if migration else "new",
    )


@router.get("/blokir", name="block_list", response_model=MasterWpPaginatedResponse)
@router.get("/", response_model=MasterWpPaginatedResponse | MasterWpMutasiMasukPaginatedResponse)
def get_masterwps(
    request: Request,
    kodepolisi: str | None = None,
    kodelokasi: str | None = None,
    tglhapus: date | Literal["null"] | None = None,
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
    is_master_kendaraan: bool = False,
    is_mutasi_keluar: bool = False,
    is_mutasi_masuk: bool = False,
    ordering: str = "-idwp",
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
    app_user: AppUserRead = Depends(get_current_appuser),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if objekbadanno is not None:
        objekbadanno = "".join(objekbadanno.split())
    bypass_status_filter = is_mutasi_keluar or is_mutasi_masuk
    block_list = request.scope["route"].name == "block_list"
    if block_list and bypass_status_filter:
        raise HTTPException(422, "Filter mutasi tidak berlaku untuk blokir.")
    if bypass_status_filter:
        if is_mutasi_keluar and is_mutasi_masuk:
            raise HTTPException(422, "Pilih satu jenis mutasi.")
        role = normalize_kdgroup(app_user.kdgroup)
        menu = "03.05." if is_mutasi_masuk else "03.06."
        if role not in EDITORS or not uc.repository.db.get(AppOtor, (role, menu)):
            raise AccessDeniedError()

    filters = {
        "kodepolisi": kodepolisi,
        "kodelokasi": kodelokasi,
        "tglhapus": tglhapus,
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
        "is_master_kendaraan": is_master_kendaraan and not (block_list or bypass_status_filter),
        "is_mutasi_keluar": is_mutasi_keluar,
        "is_mutasi_masuk": is_mutasi_masuk,
    }
    
    allowed = (set(filters) - {"status"}) | {"page", "limit", "ordering", "is_local"}
    if set(request.query_params) - allowed:
        raise HTTPException(422, "Parameter pencarian kendaraan tidak dikenal.")
    for key, value in filters.items():
        if isinstance(value, str) and key != "status":
            if any(char in value for char in ("%", "_", "\\")) or not value.strip():
                raise HTTPException(422, "Karakter pencarian tidak valid.")
            if not is_match and key not in {"stblokir", "groupblokir", "kodepolisi", "kodelokasi"} and len(value.strip()) < 3:
                raise HTTPException(422, "Masukkan minimal tiga karakter pencarian.")
    if is_mutasi_masuk:
        if objekbadanno:
            filters["objekbadanno"] = normalize_nopol(objekbadanno)
        page = 1
        limit = 10
    all_regions = can_read_master_across_regions(app_user, block=block_list)
    if is_local or not all_regions:
        if not app_user.idkabkota:
            raise AccessDeniedError("Wilayah UPT belum ditentukan.")
        filters["idkabkokta"] = app_user.idkabkota
    master_wps = uc.get_all(filters=filters, page=page, limit=limit, ordering=ordering)
    if is_mutasi_masuk:
        return MasterWpMutasiMasukPaginatedResponse(
            total=len(master_wps),
            page=page,
            limit=limit,
            data=master_wps,
        )
    total = uc.count_with_filters(filters=filters)
    return {"total": total, "page": page, "limit": limit, "data": master_wps}


@router.get("/public")
def get_masterwps_public(
    objekbadanno: str = Query(..., max_length=16),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    filters = {"objekbadanno": plate(objekbadanno), "status": "1", "is_match": True}
    records = uc.get_all(filters=filters, page=1, limit=1)
    fields = ("objekbadanno", "merk", "tipe", "warna", "bbm", "cylinder", "status",
              "jnskendid", "tahunbuat", "kdplat", "sdstnk", "tglstnk", "tglsah")
    data = []
    for row in records[:1]:
        item = {name: getattr(row, name, None) for name in fields}
        item["tagihan"] = public_bill(db, row)
        data.append(item)
    return {"total": len(data), "page": 1, "limit": 1, "data": data}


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


def _mutasi_keluar_area(user: AppUserRead, db: Session) -> int:
    if normalize_kdgroup(user.kdgroup) not in EDITORS:
        raise AccessDeniedError()
    upt = MasterUptUseCase(MasterUptRepositoryImpl(db)).get_by_id(user.idupt)
    if not upt or upt.idkabkota is None:
        raise AccessDeniedError("Wilayah UPT tidak ditemukan")
    return upt.idkabkota


@router.get("/mutasikeluar", response_model=list[MasterWpMutasiKeluarResponse])
def get_masterwp_mutasikeluar(
    objekbadanno: str = Query(..., alias="objekbadanno"),
    user: AppUserRead = Depends(get_current_appuser),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if normalize_kdgroup(user.kdgroup) == "pendaftaran":
        area = user.idkabkota
        if not area:
            raise AccessDeniedError("Wilayah UPT belum ditentukan.")
    else:
        area = _mutasi_keluar_area(user, db)
    nopol = objekbadanno.upper().translate(str.maketrans("", "", " .,-/"))
    if not nopol or not nopol.isascii() or not nopol.isalnum():
        raise HTTPException(status_code=422, detail="Format nomor polisi tidak valid.")

    return uc.search_mutasi_keluar(nopol, area)


@router.get("/mutasikeluar/tujuan", response_model=list[MutasiKeluarDestination])
def mutasi_keluar_destinations(
    user: AppUserRead = Depends(get_current_appuser),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    return uc.mutasi_destinations(_mutasi_keluar_area(user, db))


@router.get("/mutasikeluar/{idwp}", response_model=MasterWpMutasiKeluarDetail)
def get_masterwp_mutasikeluar_detail(
    idwp: int,
    user: AppUserRead = Depends(get_current_appuser),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    area = _mutasi_keluar_area(user, db)
    wp = uc.get_by_id(idwp)
    if not wp:
        raise NotFoundError("Data Kendaraan", idwp)
    details = uc.mutasi_keluar_details(wp, area, is_upt=normalize_kdgroup(user.kdgroup) in {"adminupt", "pendaftaran"})
    return MasterWpMutasiKeluarDetail(**MasterWpResponse.model_validate(wp).model_dump(), **details)


@router.post("/mutasikeluar/{idwp}/{action}", response_model=MasterWpResponse)
def save_masterwp_mutasikeluar_upt(
    idwp: int,
    action: Literal["validasi-upt", "hapus-validasi-upt"],
    user: AppUserRead = Depends(get_current_appuser),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if normalize_kdgroup(user.kdgroup) != "adminupt":
        raise AccessDeniedError()
    return uc.save_mutasi_keluar_upt(
        idwp, _mutasi_keluar_area(user, db), user.userid, cancel=action == "hapus-validasi-upt"
    )


@router.post("/mutasikeluar/validasi", response_model=MasterWpResponse)
def validate_masterwp_mutasikeluar(
    payload: MasterWpMutasiKeluarValidasiRequest,
    user: AppUserRead = Depends(get_current_appuser),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    area = _mutasi_keluar_area(user, db)
    userid = user.userid
    kdgroup = normalize_kdgroup(user.kdgroup)
    if kdgroup not in {"adminupt", "polisi", "adminpol"}:
        raise AccessDeniedError()
    normalized_objekbadanno = "".join(payload.objekbadanno.split())
    master_wp = uc.get_by_objekbadanno(normalized_objekbadanno)
    if not master_wp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="MasterWp not found")

    if kdgroup == "adminupt":
        return uc.save_mutasi_keluar_upt(master_wp.idwp, area, userid, cancel=False)

    return uc.save_police_mutasi(
        master_wp.idwp, area, userid, payload.tglvalidasi,
        idkabkota=payload.idkabkota, idkabkotaall=payload.idkabkotaall,
        idkecamatan=payload.idkecamatan, idkelurahan=payload.idkelurahan,
        namapemilik=payload.namapemilik, alamat=payload.alamat,
    )


@router.get("/mutasimasuk/waitinglist", response_model=MasterWpPaginatedResponse)
def get_masterwp_mutasimasuk_waitinglist(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=200),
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
    if kdgroup not in EDITORS:
        raise AccessDeniedError()
    if not app_user.idupt:
        return {"total": 0, "page": page, "limit": limit, "data": []}

    master_upt_uc = MasterUptUseCase(MasterUptRepositoryImpl(db))
    master_upt = master_upt_uc.get_by_id(app_user.idupt)
    if not master_upt or master_upt.idkabkota is None:
        return {"total": 0, "page": page, "limit": limit, "data": []}

    filters = {
        "idkabkokta": master_upt.idkabkota,
        "tglvalidpolout_not_null": True,
        "tglvaliduptout_not_null": True,
        "tglvalidpolin_is_null": True,
    }
    total = uc.count_with_filters(filters=filters)
    data = uc.get_all(filters=filters, page=page, limit=limit)
    return {"total": total, "page": page, "limit": limit, "data": data}

def get_incoming(request: Request, user: AppUserRead = Depends(get_current_appuser), db: Session = Depends(get_db)):
    if request.method != "GET" and normalize_kdgroup(user.kdgroup) not in ("polisi", "adminpol"):
        raise AccessDeniedError()
    return MutasiMasuk(MasterWpRepositoryImpl(db), _mutasi_keluar_area(user, db), user.userid)


@router.get("/mutasimasuk", response_model=list[MasterWpMutasiMasukListResponse])
def get_masterwp_mutasimasuk(objekbadanno: str, user=Depends(get_current_appuser), db=Depends(get_db)):
    if normalize_kdgroup(user.kdgroup) not in EDITORS or not user.idkabkota:
        raise AccessDeniedError()
    return MasterWpRepositoryImpl(db).get_all(filters={
        "objekbadanno": normalize_nopol(objekbadanno),
        "idkabkokta": user.idkabkota, "is_mutasi_masuk": True,
    }, page=1, limit=10)


@router.get("/mutasimasuk/{idwp}", response_model=MasterWpMutasiMasukDetail)
def incoming_detail(idwp: int, incoming: MutasiMasuk = Depends(get_incoming)):
    return incoming.detail(idwp)


@router.get("/mutasimasuk/{idwp}/nopol")
def check_incoming_plate(
    idwp: int, objekbadanno: str, incoming: MutasiMasuk = Depends(get_incoming),
    simeri: SimeriUseCase = Depends(get_simeri_usecase),
):
    return incoming.check_plate(idwp, objekbadanno, simeri)


@router.post("/mutasimasuk/{idwp}/validasi", response_model=MasterWpResponse)
def accept_incoming(
    idwp: int, payload: MasterWpCreate, incoming: MutasiMasuk = Depends(get_incoming),
    simeri: SimeriUseCase = Depends(get_simeri_usecase),
):
    return incoming.accept(idwp, payload, simeri)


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
    if kdgroup not in ("polisi", "adminpol"):
        raise AccessDeniedError()

    normalized_objekbadanno = "".join(payload.objekbadanno.split())
    master_wp = uc.get_by_objekbadanno(normalized_objekbadanno)
    if not master_wp:
        raise NotFoundError("Data Kendaraan", normalized_objekbadanno)
    if master_wp.idkabkokta != _mutasi_keluar_area(app_user, db):
        raise AccessDeniedError()
    if master_wp.idklasifikasi or master_wp.tglvalidpolout or master_wp.tglvaliduptout:
        raise HTTPException(409, "Gunakan proses validasi mutasi masuk dalam provinsi.")

    if payload.tglvalidasi > date.today():
        raise HTTPException(422, "Tanggal validasi tidak boleh melebihi hari ini.")
    if (master_wp.stblokir == "1" or master_wp.tglblokir or master_wp.tglhapus or
            master_wp.groupblokir or master_wp.keteblokir or master_wp.status == "0"):
        raise HTTPException(409, "Kendaraan diblokir atau tidak aktif.")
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
    incoming: MutasiMasuk = Depends(get_incoming),
):
    return incoming.cancel(payload.idwp, payload.objekbadanno)


@router.get("/perubahan")
def list_vehicle_changes(user=Depends(get_current_appuser), db: Session = Depends(get_db)):
    if normalize_kdgroup(user.kdgroup) not in EDITORS | {"administrator"}:
        raise AccessDeniedError()
    return [{"kdflow": flow, "nmflow": name} for flow, (name, _) in vehicle_changes(db).items()]


@router.get("/blokir/{idwp}", name="block_detail", response_model=MasterWpResponse)
@router.get("/{idwp}", response_model=MasterWpResponse)
def get_masterwp(request: Request, idwp: int, uc: MasterWpUseCase = Depends(get_usecase), user=Depends(get_current_appuser)):
    master_wp = uc.get_by_id(idwp)
    all_regions = can_read_master_across_regions(
        user, block=request.scope["route"].name == "block_detail",
    )
    if master_wp and normalize_kdgroup(user.kdgroup) == "dealer":
        # Dealer detail follows the same active-record scope as Master Kendaraan.
        if master_wp.status != "1" or master_wp.insidentil not in ("N", "0"):
            raise HTTPException(status_code=404, detail="MasterWp not found")
    if not master_wp or (not all_regions and (not user.idkabkota or master_wp.idkabkokta != user.idkabkota)):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterWp not found",
        )
    return master_wp


@router.patch("/{idwp}", response_model=MasterWpResponse)
@router.put("/{idwp}", response_model=MasterWpResponse)
def update_masterwp(
    idwp: int,
    payload: MasterWpUpdate,
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    if payload.tglvaliduptout is not None or payload.tglvalidpolout is not None:
        # Legacy clients can submit outgoing approvals on a master edit URL.
        if not db.get(AppOtor, (normalize_kdgroup(user.kdgroup), "03.06.")):
            raise AccessDeniedError()
    wp = MasterWpRepositoryImpl(db).lock_vehicle(idwp)
    if not wp:
        raise NotFoundError("Kendaraan", idwp)
    check_area(user, wp.idkabkokta)
    if normalize_kdgroup(user.kdgroup) != "administrator":
        if "idkabkokta" in payload.model_fields_set and payload.idkabkokta != user.idkabkota:
            raise AccessDeniedError("Gunakan proses mutasi untuk mengubah wilayah.")
    master_wp = _save_masterwp_update(payload, user, db, uc, wp)
    if not master_wp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="MasterWp not found",
        )
    return master_wp


@router.delete("/{idwp}")
def delete_masterwp(idwp: int, user=Depends(get_current_appuser), uc: MasterWpUseCase = Depends(get_usecase)):
    vehicle = uc.repository.lock_vehicle(idwp)
    if not vehicle:
        raise NotFoundError("Kendaraan", idwp)
    check_area(user, vehicle.idkabkokta)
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
    user: AppUserRead = Depends(get_current_appuser),
    db: Session = Depends(get_db),
    uc: MasterWpUseCase = Depends(get_usecase),
):
    existing_master_wp = uc.get_by_id(idwp)
    if existing_master_wp:
        check_area(user, existing_master_wp.idkabkokta)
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
    if normalize_kdgroup(user.kdgroup) in ("polisi", "adminpol") and payload.tglvalidpolout is None:
        raise UnprocessableEntityError(
            {"tglvalidpolout": "Tanggal validasi wajib diisi."}, "Tanggal Validasi Kepolisian wajib diisi."
        )
    outgoing = payload.tglvaliduptout is not None or payload.tglvalidpolout is not None
    if not outgoing:
        raise AccessDeniedError("Gunakan menu Master Kendaraan untuk mengubah data.")
    master_wp = _save_masterwp_update(payload, user, db, uc, existing_master_wp)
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
        raise NotFoundError("User", userid)

    kdgroup = normalize_kdgroup(getattr(app_user, "kdgroup", ""))
    if kdgroup not in ("polisi", "adminpol"):
        raise AccessDeniedError()

    if payload.tglvalidpolin is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="tglvalidpolin is required",
        )

    normalized_objekbadanno = plate(payload.objekbadanno)
    nopollama = plate(payload.nopollama) if (payload.nopollama or "").strip() else None
    kdhist = registration_history(normalized_objekbadanno, nopollama)
    if nopollama:
        existing_old_data = uc.get_by_objekbadanno(nopollama)
        if existing_old_data:
            raise HTTPException(409, "Gunakan proses mutasi masuk dalam provinsi untuk kendaraan terdaftar.")
    validinbypol = userid
    master_wp_status = "1"
    idkabkota = _mutasi_keluar_area(app_user, db)
    if payload.idkabkokta not in (None, idkabkota):
        raise AccessDeniedError("Wilayah tujuan tidak sesuai dengan UPT.")
    prepare_creation(payload, userid, incoming=True)
    validate_location(uc.repository, idkabkota, payload.idkecamatan, payload.idkelurahan)
    if uc.get_by_objekbadanno(normalized_objekbadanno):
        raise HTTPException(409, "Nopol sudah terdaftar.")

    master_wp = uc.create(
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
        idkabkota,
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
        master_wp_status,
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
        userupdhist=userid,
        kdhist=kdhist,
    )
    return master_wp
