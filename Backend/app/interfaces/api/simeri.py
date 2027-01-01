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
    return SimeriUseCase(
        SimeriClient(url),
        jns_guna_repo,
        master_kelurahan_repo,
        master_kecamatan_repo,
        master_kabkota_repo,
        jns_kendaraan_repo,
        jns_plat_repo,
        master_ktp_repo
    )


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
        
        return fetch_data(objekbadanno, True, user_bpkbid, uc)
        
    except SimeriClientError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc

@router.get("/tarikdata")
def tarikdata_simeri(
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
        
        return fetch_data(objekbadanno, False, user_bpkbid, uc)
        
    except SimeriClientError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    
def fetch_data(
        objekbadanno: str,
        validate_wilayah: bool,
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
    first = None
    if isinstance(data, list) and data:
        first = data[0] if isinstance(data[0], dict) else None
    elif isinstance(data, dict):
        first = data
    if isinstance(first, dict):
        if validate_wilayah:
            wilayah_bpkbid = first.get("KodeWilayah")
            if wilayah_bpkbid and str(wilayah_bpkbid) != user_bpkbid:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="User tidak diizinkan mengambil data di luar wilayah",
                )
        if first.get("STATUS") == "0":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=first.get("DESKRIPSI", "SIM ERI returned STATUS=0"),
            )
    return uc.map_to_masterwp(raw)
