import json
import os
from urllib.parse import unquote

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.session_store import APPUSER_SESSIONS
from app.infrastructure.repositories.appuser_repository_impl import AppUserRepositoryImpl
from app.infrastructure.repositories.jnsguna_repository_impl import JnsGunaRepositoryImpl
from app.infrastructure.repositories.masterkelurahan_repository_impl import (
    MasterKelurahanRepositoryImpl,
)
from app.infrastructure.repositories.masterkecamatan_repository_impl import MasterKecamatanRepositoryImpl
from app.infrastructure.repositories.masterkabkota_repository_impl import MasterKabKotaRepositoryImpl
from app.infrastructure.repositories.masterupt_repository_impl import MasterUptRepositoryImpl
from app.infrastructure.repositories.jnskendaraan_repository_impl import JnsKendaraanRepositoryImpl
from app.infrastructure.repositories.jnsplat_repository_impl import JnsPlatRepositoryImpl
from app.infrastructure.repositories.masterktp_repository_impl import MasterKtpRepositoryImpl
from app.infrastructure.repositories.mastermerk_repository_impl import MasterMerkRepositoryImpl
from app.infrastructure.repositories.jnsmilik_repository_impl import JnsMilikRepositoryImpl
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.infrastructure.clients.simeri_client import (
    SimeriClient,
    SimeriClientError,
)
from app.usecases.appuser_usecase import AppUserUseCase
from app.usecases.masterkabkota_usecase import MasterKabKotaUseCase
from app.usecases.masterupt_usecase import MasterUptUseCase
from app.usecases.simeri_usecase import SimeriUseCase

router = APIRouter(prefix="/api/v1/simeri", tags=["simeri"])
bearer_scheme = HTTPBearer(auto_error=False)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db)) -> SimeriUseCase:
    base_url = os.environ.get("SIM_ERI_BASE_URL")
    if not base_url:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="SIM_ERI_BASE_URL is not configured",
        )
    
    url = base_url + "/webservices/dipenda/pendaftaran.php"
    jns_guna_repo = JnsGunaRepositoryImpl(db)
    master_kelurahan_repo = MasterKelurahanRepositoryImpl(db)
    master_kecamatan_repo = MasterKecamatanRepositoryImpl(db)
    master_kabkota_repo = MasterKabKotaRepositoryImpl(db)
    jns_kendaraan_repo = JnsKendaraanRepositoryImpl(db)
    jns_plat_repo = JnsPlatRepositoryImpl(db)
    master_ktp_repo = MasterKtpRepositoryImpl(db)
    master_merk_repo = MasterMerkRepositoryImpl(db)
    jns_milik_repo = JnsMilikRepositoryImpl(db)
    return SimeriUseCase(
        SimeriClient(url),
        jns_guna_repo,
        master_kelurahan_repo,
        master_kecamatan_repo,
        master_kabkota_repo,
        jns_kendaraan_repo,
        jns_plat_repo,
        master_ktp_repo,
        master_merk_repo,
        jns_milik_repo,
        MasterWpRepositoryImpl(db),
    )


@router.get("/tarikdata")
@router.get("/pendaftaran")
def pendaftaran_simeri(
    objekbadanno: str | None = Query(None),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: SimeriUseCase = Depends(get_usecase),
):
    try:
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
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User tidak diizinkan mengambil data di luar wilayah",
            )
        master_upt_uc = MasterUptUseCase(MasterUptRepositoryImpl(db))
        master_upt = master_upt_uc.get_by_id(app_user.idupt)
        if not master_upt or master_upt.idkabkota is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User tidak diizinkan mengambil data di luar wilayah",
            )
        master_kabkota_uc = MasterKabKotaUseCase(MasterKabKotaRepositoryImpl(db))
        master_kabkota = master_kabkota_uc.get_by_id(master_upt.idkabkota)
        if not master_kabkota or not master_kabkota.bpkbid:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User tidak diizinkan mengambil data di luar wilayah",
            )
        user_bpkbid = str(master_kabkota.bpkbid)

        if not objekbadanno:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="objekbadanno is required",
            )
        
        return fetch_data(objekbadanno, user_bpkbid, uc)
        
    except SimeriClientError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc


def fetch_data(
        objekbadanno: str,
        user_bpkbid: str,
        uc: SimeriUseCase = Depends(get_usecase)):
    decoded = unquote(objekbadanno)
    nopol = decoded.strip().split()
    if len(nopol) != 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="format nopol salah",
        )
    nopola, nopolb, nopolc = nopol
    params = {
        "nopola": nopola,
        "nopolb": nopolb,
        "nopolc": nopolc,
    }
    raw = uc.fetch({k: v for k, v in params.items() if v is not None})
    data = raw.get("data")
    if isinstance(data, str):
        try:
            data = json.loads(data)
        except json.JSONDecodeError:
            data = None
    records = data if isinstance(data, list) else [data]
    if len(records) == 1 and isinstance(records[0], dict) and records[0].get("STATUS") == "0":
        if "DATA TIDAK DITEMUKAN DALAM DATABASE" in str(records[0].get("DESKRIPSI", "")).upper():
            raise HTTPException(404, "DATA TIDAK DITEMUKAN DALAM DATABASE")
        raise HTTPException(400, "Data SIM ERI tidak tersedia.")
    if not records or any(not isinstance(row, dict) or str(row.get("KodeWilayah") or "") != user_bpkbid for row in records):
        raise HTTPException(403, "Wilayah kendaraan tidak sesuai.")
    return uc.map_to_masterwp({**raw, "data": data})

@router.get("/validasi")
def validasi_data_simeri(
    objekbadanno: str | None = Query(None),
    nopollama: str | None = Query(None),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    uc: SimeriUseCase = Depends(get_usecase),
):
    try:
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
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User tidak diizinkan mengambil data di luar wilayah",
            )
        master_upt_uc = MasterUptUseCase(MasterUptRepositoryImpl(db))
        master_upt = master_upt_uc.get_by_id(app_user.idupt)
        if not master_upt or master_upt.idkabkota is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="User tidak diizinkan mengambil data di luar wilayah",
            )
        if not objekbadanno or not nopollama:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="objekbadanno and nopollama are required",
            )

        return uc.validate_data(objekbadanno, nopollama, master_upt.idkabkota)

    except SimeriClientError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
