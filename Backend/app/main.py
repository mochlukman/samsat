import logging
import hmac
import os
import re

from app.core.access_policy import DROPDOWN_PATHS, PUBLIC, is_superadmin, permits, limits

from sqlalchemy import literal, select
from app.core.menu_policy import form_menu
from app.core.vehicle_policy import vehicle_menu
from app.core.setoran_policy import MENU as SETORAN_MENU
from app.infrastructure.orm.models import AppOtor
from sqlalchemy.exc import IntegrityError
from fastapi import Depends, FastAPI, Request, status
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette._utils import get_route_path
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import frontend_origins, load_env
from app.domain.entities.appuser import is_account_active
from app.core.database import Base, engine, SessionLocal
from app.core.session_store import APPUSER_SESSIONS, COOKIE, browser_proof
from app.infrastructure.orm.table_registry import TABLE_NAMES, create_tables
from app.infrastructure.orm.models import AppGroupUser as AppGroupUserModel
from app.infrastructure.orm.models import AppUser as AppUserModel
from app.interfaces.api.table_router import create_table_router
from app.interfaces.api import (
    appgroupuser,
    appotor,
    approle,
    appuser,
    dynamic_records,
    infopemda,
    jnsbobot,
    jnsguna,
    jnshist,
    jnsjr,
    jnskatkendaraan,
    jnskendaraan,
    jnsmodel,
    jnsmilik,
    jnsstrurek,
    jnspajak,
    jnsplat,
    jnsprogresif,
    jnsranmor,
    jnstarif,
    jnsumum,
    mapjnspendapatan,
    masterab,
    masterabdet,
    masterbadan,
    masterbank,
    masterbbm,
    masterbendahara,
    masterflow,
    masterhapusdenda,
    masterhistory,
    masterjabttd,
    masterjnspendapatan,
    masterkabkota,
    masterkabkotaall,
    masterkaupt,
    masterkb,
    masterkbdet,
    masterkecamatan,
    masterkelurahan,
    masterkiosk,
    masterktp,
    masterlibur,
    mastermerk,
    masternpwpd,
    masterpegawai,
    masterprovinsi,
    masterrekd,
    masterreknrc,
    masterrt,
    masterrw,
    mastertarif,
    mastertarifnjop,
    masterteks,
    masterupt,
    masteruunjop,
    masterwp,
    masterwpdata,
    targetpendapatan,
    transdatakohir,
    transhistpendataan,
    transhistpendataandet,
    transhistpenetapan,
    transpendataan,
    transpendataandet,
    transpenetapan,
    transsts,
    simeri,
    users,
    report,
    pendataan,
    penetapan,
    ketetapan,
    pembayaran,
    setoran_pajak,
    rptdatapemilik,
    rptpiutang,
    rptakhirpajak,
    rptranmorbaru,
    rptmutasimasuk,
    rptmutasikeluar,
    rptdatablokir,
    rptsuratteguran,
    rptdatatunggakan,
    rptsetoranbpp,
    rptrekappenerimaan,
    rptindukteguran,
    rptrealisasipendapatan,
    rptrealisasipendapatanwilayah,
    rptinduksemuatunggakan,
    rptrekapitulasi,
    rptdaftarskp,
    jasa_raharja,
    hitung_tarif,
    tax_relief,
    surat_tagihan,
    penagihan,
    pengajuan,
    surat_teguran,
)
from app.core.error_handlers import (
    access_denied_exception_handler,
    register_exception_handlers,
    unauthorized_exception_handler,
)
from app.core.exceptions import AccessDeniedError, PaymentValidationDenied, UnauthorizedError

load_env()
Base.metadata.create_all(bind=engine)
create_tables()

_METHOD_TO_FLAG = {
    "GET": "stview",
    "POST": "stinsert",
    "PUT": "stupdate",
    "PATCH": "stupdate",
    "DELETE": "stdelete",
}
_DOCS = os.getenv("ENABLE_API_DOCS") == "1"
_bearer_scheme = HTTPBearer(auto_error=False)


async def _openapi_bearer_hint(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
):
    # This dependency exists to tell OpenAPI/Swagger that routes use Bearer auth.
    # Enforcement still happens in middleware.
    return credentials


app = FastAPI(
    title="Clean Architecture Users API",
    docs_url="/" if _DOCS else None,
    openapi_url="/openapi.json" if _DOCS else None,
    redoc_url=None,
    dependencies=[Depends(_openapi_bearer_hint)],
    swagger_ui_parameters={"filter": True}
)


@app.get("/health", include_in_schema=False)
def health():
    return {"service": "esamsat-api", "status": "ok"}


_CORS_ALLOWED_ORIGINS = frontend_origins()

app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _apply_cors_headers(request: Request, response: JSONResponse):
    origin = request.headers.get("origin")
    if origin and origin in _CORS_ALLOWED_ORIGINS:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Vary"] = "Origin"
        response.headers["Access-Control-Allow-Credentials"] = "true"
    return response


def _cors_json_response(request: Request, status_code: int, content: dict):
    response = JSONResponse(status_code=status_code, content=content)
    return _apply_cors_headers(request, response)



@app.exception_handler(IntegrityError)
async def handle_integrity_error(request: Request, exc: IntegrityError):
    code = getattr(exc.orig, "pgcode", None)
    messages = {
        "23505": "Data sudah digunakan. Periksa kembali nilai unik yang dimasukkan.",
        "23503": "Data referensi tidak tersedia. Muat ulang pilihan data lalu simpan kembali.",
        "23502": "Data wajib belum lengkap. Lengkapi formulir sebelum menyimpan.",
    }
    return _cors_json_response(
        request, 409, {"detail": messages.get(code, "Data tidak memenuhi aturan database.")}
    )


def _get_group_permission(userid: str, required_flag: str | None, menu=None):
    with SessionLocal() as db:
        permission_flag = literal("Y") if required_flag is None else getattr(AppGroupUserModel, required_flag)
        permission = db.execute(
            select(AppUserModel.kdgroup, AppUserModel.status, AppUserModel.kdtahap, AppUserModel.masaaktif, permission_flag)
            .select_from(AppUserModel)
            .outerjoin(AppGroupUserModel, AppGroupUserModel.kdgroup == AppUserModel.kdgroup)
            .where(AppUserModel.userid == userid)
        ).first()
        if permission and menu and not is_superadmin(permission[0]):
            roles = menu if isinstance(menu, tuple) else (menu,)
            grant = db.scalar(select(AppOtor.roleid).where(
                AppOtor.kdgroup == permission[0], AppOtor.roleid.in_(roles)
            ).limit(1))
            if not grant:
                return (*permission[:4], "N")
        return permission


@app.middleware("http")
async def enforce_group_permissions(request: Request, call_next):
    if request.method == "OPTIONS": 
        return await call_next(request)

    path = get_route_path(request.scope).rstrip("/")
    if not path.startswith("/api/v1/"):
        return await call_next(request)
    if len(request.scope["query_string"]) > 4096 or any(
        len(value) > 256 for _, value in request.query_params.multi_items()
    ):
        return _cors_json_response(request, 422, {"detail": "Parameter terlalu panjang."})
    if (request.method, path) in PUBLIC:
        ip = request.client.host if request.client else "unknown"
        if await run_in_threadpool(limits.exceeded, (path, ip), 20 if request.method == "POST" else 60):
            return _cors_json_response(request, 429, {"detail": "Coba lagi dalam satu menit."})
        return await call_next(request)

    required_flag = _METHOD_TO_FLAG.get(request.method)
    if required_flag is None:
        return _cors_json_response(request, 405, {"detail": "Metode tidak diizinkan."})

    is_dropdown = request.method == "GET" and path in DROPDOWN_PATHS
    if is_dropdown:
        required_flag = None

    auth_header = request.headers.get("authorization", "")
    scheme, _, token = auth_header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        response = await unauthorized_exception_handler(
            request, UnauthorizedError("Autentikasi diperlukan.")
        )
        return _apply_cors_headers(request, response)

    if token.startswith("csrf-"):
        cookie = request.cookies.get(COOKIE, "")
        if (not cookie or not hmac.compare_digest(token.encode(), browser_proof(cookie).encode())
                or not (request.headers.get("origin") in _CORS_ALLOWED_ORIGINS
                        or request.headers.get("sec-fetch-site") == "same-origin")):
            return _cors_json_response(request, 401, {"detail": "Sesi browser tidak valid."})
        token = cookie
        # Existing route dependencies consume HTTPBearer from the downstream scope.
        request.scope["headers"] = [
            (key, value) for key, value in request.scope["headers"] if key.lower() != b"authorization"
        ] + [(b"authorization", f"Bearer {token}".encode())]
    userid = await run_in_threadpool(APPUSER_SESSIONS.get_userid, token)
    if userid is None:
        response = await unauthorized_exception_handler(
            request, UnauthorizedError("Token tidak valid atau sudah kedaluwarsa.")
        )
        return _apply_cors_headers(request, response)

    # Pool checkout must yield to requests that are releasing their connections.
    menu = None if is_dropdown else vehicle_menu(request.method, path) or form_menu(path)
    if not is_dropdown and (path == "/api/v1/setoran-pajak" or path.startswith("/api/v1/setoran-pajak/")):
        menu = SETORAN_MENU
    permission = await run_in_threadpool(_get_group_permission, userid, required_flag, menu)
    if permission is None:
        response = await unauthorized_exception_handler(
            request, UnauthorizedError("Pengguna tidak ditemukan.")
        )
        return _apply_cors_headers(request, response)

    kdgroup, active, stage, expiry, allowed = permission
    if not is_account_active(active, stage, expiry):
        await run_in_threadpool(APPUSER_SESSIONS.revoke, token)
        return _cors_json_response(request, 401, {"detail": "Akun tidak aktif."})
    if path == "/api/v1/appuser/logout" and request.method == "POST":
        return await call_next(request)
    if not is_dropdown and (allowed != "Y" or not permits(kdgroup, request.method, path, userid)):
        error = AccessDeniedError("Akses tidak diizinkan.")
        if (
            (request.method == "PATCH" and re.fullmatch(r"/api/v1/pembayaran/[0-9]+/validasi-polisi/?", path))
            or (request.method in {"GET", "PATCH"} and re.fullmatch(r"/api/v1/pembayaran/[0-9]+/validasi-jr/?", path))
        ):
            error = PaymentValidationDenied()
        response = await access_denied_exception_handler(request, error)
        return _apply_cors_headers(request, response)

    request.state.appuser_scope = None if is_superadmin(kdgroup) else userid
    return await call_next(request)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    try:
        response = await call_next(request)
    except Exception:
        logging.getLogger(__name__).exception("Unhandled API error")
        response = JSONResponse({}, status_code=500)
    if response.status_code == 429:
        response.headers["Retry-After"] = "60"
    if response.status_code >= 500:
        response = _cors_json_response(request, response.status_code, {"detail": "Layanan gagal memproses permintaan."})
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "no-store"
    if get_route_path(request.scope).startswith("/api/"):
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
    if request.url.scheme == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
    return response


app.include_router(users.router)
app.include_router(dynamic_records.router)
app.include_router(appgroupuser.router)
app.include_router(appotor.router)
app.include_router(approle.router)
app.include_router(appuser.router)
app.include_router(infopemda.router)
app.include_router(jnsbobot.router)
app.include_router(jnsguna.router)
app.include_router(jnshist.router)
app.include_router(jnsjr.router)
app.include_router(jnskatkendaraan.router)
app.include_router(jnskendaraan.router)
app.include_router(jnsmodel.router)
app.include_router(jnsmilik.router)
app.include_router(jnsstrurek.router)
app.include_router(jnspajak.router)
app.include_router(jnsplat.router)
app.include_router(jnsprogresif.router)
app.include_router(jnsranmor.router)
app.include_router(jnstarif.router)
app.include_router(jnsumum.router)
app.include_router(mapjnspendapatan.router)
app.include_router(masterab.router)
app.include_router(masterabdet.router)
app.include_router(masterbadan.router)
app.include_router(masterbank.router)
app.include_router(masterbbm.router)
app.include_router(masterbendahara.router)
app.include_router(masterflow.router)
app.include_router(masterhapusdenda.router)
app.include_router(masterhistory.router)
app.include_router(masterjabttd.router)
app.include_router(masterjnspendapatan.router)
app.include_router(masterkabkota.router)
app.include_router(masterkabkotaall.router)
app.include_router(masterkaupt.router)
app.include_router(masterkb.router)
app.include_router(masterkbdet.router)
app.include_router(masterkecamatan.router)
app.include_router(masterkelurahan.router)
app.include_router(masterkiosk.router)
app.include_router(masterktp.router)
app.include_router(masterlibur.router)
app.include_router(mastermerk.router)
app.include_router(masternpwpd.router)
app.include_router(masterpegawai.router)
app.include_router(masterprovinsi.router)
app.include_router(masterrekd.router)
app.include_router(masterreknrc.router)
app.include_router(masterrt.router)
app.include_router(masterrw.router)
app.include_router(mastertarif.router)
app.include_router(mastertarifnjop.router)
app.include_router(masterteks.router)
app.include_router(masterupt.router)
app.include_router(masteruunjop.router)
app.include_router(masterwp.router)
app.include_router(masterwpdata.router)
app.include_router(targetpendapatan.router)
app.include_router(transdatakohir.router)
app.include_router(transhistpendataan.router)
app.include_router(transhistpendataandet.router)
app.include_router(transhistpenetapan.router)
app.include_router(transpendataan.router)
app.include_router(transpendataandet.router)
app.include_router(transpenetapan.router)
app.include_router(transsts.router)
app.include_router(simeri.router)
app.include_router(report.router)
app.include_router(pendataan.router)
app.include_router(penetapan.router)
app.include_router(ketetapan.router)
app.include_router(pembayaran.router)
app.include_router(setoran_pajak.router)
app.include_router(rptdatapemilik.router)
app.include_router(rptpiutang.router)
app.include_router(rptakhirpajak.router)
app.include_router(rptranmorbaru.router)
app.include_router(rptmutasimasuk.router)
app.include_router(rptmutasikeluar.router)
app.include_router(rptdatablokir.router)
app.include_router(rptsuratteguran.router)
app.include_router(rptdatatunggakan.router)
app.include_router(rptsetoranbpp.router)
app.include_router(rptrekappenerimaan.router)
app.include_router(rptindukteguran.router)
app.include_router(rptrealisasipendapatan.router)
app.include_router(rptrealisasipendapatanwilayah.router)
app.include_router(rptinduksemuatunggakan.router)
app.include_router(rptrekapitulasi.router)
app.include_router(rptdaftarskp.router)
app.include_router(jasa_raharja.router)
app.include_router(hitung_tarif.router)
app.include_router(tax_relief.router)
app.include_router(surat_tagihan.router)
app.include_router(penagihan.router)
app.include_router(pengajuan.router)
app.include_router(surat_teguran.router)

custom_table_routes = {
    "users",
    "dynamic_records",
    "appgroupuser",
    "appotor",
    "approle",
    "appuser",
    "infopemda",
    "jnsbobot",
    "jnsguna",
    "jnshist",
    "jnsjr",
    "jnskatkendaraan",
    "jnskendaraan",
    "jnsmodel",
    "jnsmilik",
    "jnsstrurek",
    "jnspajak",
    "jnsplat",
    "jnsprogresif",
    "jnsranmor",
    "jnstarif",
    "jnsumum",
    "mapjnspendapatan",
    "masterab",
    "masterabdet",
    "masterbadan",
    "masterbank",
    "masterbbm",
    "masterbendahara",
    "masterflow",
    "masterhapusdenda",
    "masterhistory",
    "masterjabttd",
    "masterjnspendapatan",
    "masterkabkota",
    "masterkabkotaall",
    "masterkaupt",
    "masterkb",
    "masterkbdet",
    "masterkecamatan",
    "masterkelurahan",
    "masterkiosk",
    "masterktp",
    "masterlibur",
    "mastermerk",
    "masternpwpd",
    "masterpegawai",
    "masterprovinsi",
    "masterrekd",
    "masterreknrc",
    "masterrt",
    "masterrw",
    "mastertarif",
    "mastertarifnjop",
    "masterteks",
    "masterupt",
    "masteruunjop",
    "masterwp",
    "masterwpdata",
    "targetpendapatan",
    "transdatakohir",
    "transhistpendataan",
    "transhistpendataandet",
    "transhistpenetapan",
    "transpendataan",
    "transpendataandet",
    "transpenetapan",
    "transsts",
}

for table_name in TABLE_NAMES:
    if table_name in custom_table_routes:
        continue
    app.include_router(create_table_router(table_name))

register_exception_handlers(app)
