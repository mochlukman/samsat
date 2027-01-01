from fastapi import Depends, FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import load_env
from app.core.database import Base, engine, SessionLocal
from app.core.session_store import APPUSER_SESSIONS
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
    rptakhirpajak,
    rptranmorbaru,
    rptmutasimasuk,
    rptmutasikeluar,
    rptdatablokir,
    rptsuratteguran,
    rptdatatunggakan,
    penagihan,
    rptsetoranbpp,
    rptrekappenerimaan,
    rptdaftarskp
)
from app.interfaces.api.sqlserver import auth as sqlserver_auth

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
_BYPASS_PATHS = {
    "/api/v1/appuser/login",
    "/api/v1/sidolabatagi/validate_login",
    "/api/v1/sidolabatagi/update_password",
    "/api/v1/infopemda/",
    "/api/v1/masterkabkota/transparansi",
    "/api/v1/masterwp/public",
    "/api/v1/masterwp/transparansi/total",
    "/api/v1/masterwp/transparansi/by-kabkota",
    "/openapi.json",
    "/docs",
    "/",
}
_bearer_scheme = HTTPBearer(auto_error=False)


async def _openapi_bearer_hint(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
):
    # This dependency exists to tell OpenAPI/Swagger that routes use Bearer auth.
    # Enforcement still happens in middleware.
    if (
        request.method == "OPTIONS"
        or request.url.path in _BYPASS_PATHS
        or request.url.path.startswith("/api/v1/penagihan")
    ):
        return None
    return credentials


app = FastAPI(
    title="Clean Architecture Users API",
    docs_url="/",
    redoc_url=None,
    dependencies=[Depends(_openapi_bearer_hint)],
)

_CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:5176",
    "http://127.0.0.1:5176",
    "http://localhost:5177",
    "http://localhost:5178",
    "http://localhost:5174",
    "http://esamsatdemo.usadi.co.id",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _cors_json_response(request: Request, status_code: int, content: dict):
    response = JSONResponse(status_code=status_code, content=content)
    origin = request.headers.get("origin")
    if origin and origin in _CORS_ALLOWED_ORIGINS:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Vary"] = "Origin"
        response.headers["Access-Control-Allow-Credentials"] = "true"
    return response


def _is_public_masterwp_lookup(request: Request) -> bool:
    if request.method != "GET":
        return False
    if request.url.path.rstrip("/") != "/api/v1/masterwp":
        return False
    qp = request.query_params
    allowed_keys = {"objekbadanno", "is_match"}
    keys = set(qp.keys())
    if not {"objekbadanno", "is_match"}.issubset(keys):
        return False
    if not keys.issubset(allowed_keys):
        return False
    return bool(qp.get("objekbadanno"))


@app.middleware("http")
async def enforce_group_permissions(request: Request, call_next):
    if request.method == "OPTIONS": 
        return await call_next(request)

    path = request.url.path
    if (
        not path.startswith("/api/v1")
        or path in _BYPASS_PATHS
        or path.startswith("/api/v1/penagihan")
    ):
        return await call_next(request)
    if _is_public_masterwp_lookup(request):
        return await call_next(request)

    required_flag = _METHOD_TO_FLAG.get(request.method)
    if required_flag is None:
        return await call_next(request)

    auth_header = request.headers.get("authorization", "")
    scheme, _, token = auth_header.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return _cors_json_response(
            request,
            status.HTTP_401_UNAUTHORIZED,
            {"detail": "Not authenticated"},
        )

    userid = APPUSER_SESSIONS.get_userid(token)
    if userid is None:
        return _cors_json_response(
            request,
            status.HTTP_401_UNAUTHORIZED,
            {"detail": "Invalid or expired token"},
        )

    db = SessionLocal()
    try:
        user = db.query(AppUserModel).filter(AppUserModel.userid == userid).first()
        if not user:
            return _cors_json_response(
                request,
                status.HTTP_401_UNAUTHORIZED,
                {"detail": "User not found"},
            )

        group = (
            db.query(AppGroupUserModel)
            .filter(AppGroupUserModel.kdgroup == user.kdgroup)
            .first()
        )
        if not group or getattr(group, required_flag, None) != "Y":
            return _cors_json_response(
                request,
                status.HTTP_403_FORBIDDEN,
                {
                    "detail": (
                        f"Not allowed: {required_flag} must be 'Y' for kdgroup={user.kdgroup}"
                    )
                },
            )
    finally:
        db.close()

    return await call_next(request)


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
app.include_router(rptakhirpajak.router)
app.include_router(rptranmorbaru.router)
app.include_router(rptmutasimasuk.router)
app.include_router(rptmutasikeluar.router)
app.include_router(rptdatablokir.router)
app.include_router(rptsuratteguran.router)
app.include_router(rptdatatunggakan.router)
app.include_router(penagihan.router)
app.include_router(rptsetoranbpp.router)
app.include_router(rptrekappenerimaan.router)
app.include_router(sqlserver_auth.router)
app.include_router(rptdaftarskp.router)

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
    "penagihan",
}

for table_name in TABLE_NAMES:
    if table_name in custom_table_routes:
        continue
    app.include_router(create_table_router(table_name))
