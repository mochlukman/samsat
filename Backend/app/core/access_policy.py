"""HTTP permissions in addition to the database CRUD flags."""
import re
from hashlib import sha256
from time import time

from sqlalchemy import BigInteger, Column, Integer, String, case, delete
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from app.core.database import Base, SessionLocal
from app.core.menu_policy import REPORTS
from app.core.setoran_policy import permits_setoran
from app.core.vehicle_policy import HISTORY, POLICE, permits_vehicle

from fastapi import HTTPException

PUBLIC = {
    ("POST", "/api/v1/appuser/login"),
    ("GET", "/api/v1/infopemda"),
    ("GET", "/api/v1/masterkabkota/transparansi"),
    ("GET", "/api/v1/masterwp/public"),
    ("GET", "/api/v1/masterwp/transparansi/total"),
    ("GET", "/api/v1/masterwp/transparansi/by-kabkota"),
}
# Exact lookup routes only. A dynamic record ID can also equal "dropdown".
DROPDOWN_PATHS = {
    f"/api/v1/{resource}/dropdown"
    for resource in (
        "jnsguna", "jnskendaraan", "jnsmilik", "jnsmodel", "jnspajak",
        "masterkabkota", "masterkecamatan", "masterkelurahan", "masterktp",
        "mastermerk", "masterpegawai", "masterrt", "masterrw",
    )
} | {"/api/v1/pendataan/flow", "/api/v1/hitung-tarif/flow"}

REGISTRATION = {"pendaftaran", "adminupt"}
PAYMENT = {"penerimaan", "adminupt"}
COLLECTION = {"penagihan", "adminupt"}
PENAGIHAN_OPERATORS = COLLECTION | {"administrator"}
ASSESSMENT = {"penetapan", "adminupt"}
REPORT = REGISTRATION | POLICE | PAYMENT | COLLECTION | ASSESSMENT | {"bapenda"}
OPERATIONS = REGISTRATION | POLICE | PAYMENT | COLLECTION | ASSESSMENT | {"jr", "adminjr", "bapenda", "hittarif"}
REFERENCE = {
    "infopemda", "approle", "masterkabkota", "masterkabkotaall", "masterupt",
    "masterprovinsi", "masterkecamatan", "masterkelurahan", "masterrt", "masterrw",
    "mastermerk", "masterbbm", "masterflow", "masterlibur", "masterjnspendapatan",
    "masterbank", "mastertarif", "mastertarifnjop", "masterrekd", "masterreknrc",
    "masteruunjop", "mapjnspendapatan", "masterteks",
}


def is_superadmin(group: str) -> bool:
    return (group or "").strip().lower() == "administrator"


def permits(group: str, method: str, path: str, userid: str | None = None) -> bool:
    role = (group or "").strip().lower()
    path = path.removeprefix("/api/v1/").rstrip("/")
    module = path.split("/", 1)[0]
    read = method == "GET"
    if not role:
        return False
    # Sheet 03 restrictions precede the fallback for administrative tools.
    if module == "transaksi-penagihan":
        return (read and role == "bapenda") or (
            role in PENAGIHAN_OPERATORS and method in {"GET", "POST", "PUT", "DELETE"}
        )
    if module == "pendataan":
        return role in REGISTRATION or (read and role == "penetapan")
    if module == "penetapan":
        return role in ASSESSMENT
    if module == "pengajuan":
        return role in REGISTRATION | ASSESSMENT
    if module == "surat-tagihan":
        return role in COLLECTION | {"administrator"} or (read and role == "stpd")
    if module == "masterwp":
        return permits_vehicle(role, method, path)
    if module == "report":
        report = path.partition("/")[2]
        grant = REPORTS.get(report) or REPORTS.get(report.partition("/")[0])
        if grant == "09.07.":
            return role in {"jr", "adminjr"} and (
                read or (method == "POST" and report == "jasa-raharja/kirim")
            )
        if grant:
            if not read:
                return False
            if grant == "09.06.":
                return role in {"administrator", "bapenda"}
            if grant == "09.05.":
                return role in COLLECTION | {"administrator", "bapenda"}
            if isinstance(grant, tuple):  # Shared Rekap Penerimaan, rows 26 and 53
                return role in REPORT | POLICE | {"administrator", "jr", "adminjr"}
            if grant.startswith("09."):
                return role in OPERATIONS - {"hittarif"} or is_superadmin(role)
            return role in REPORT or is_superadmin(role)
    if module == "pembayaran" and path.endswith(("/validasi-polisi", "/validasi-jr")) and not read:
        validators = POLICE if path.endswith("/validasi-polisi") else {"jr", "adminjr"}
        return method == "PATCH" and role in validators
    if module == "setoran-pajak":
        return permits_setoran(role, method, path)
    if module in {"transsts", "transstsdet"} and not read:
        return False
    if is_superadmin(role):
        return True
    if (method, path) in {("GET", "appuser/me"), ("POST", "appuser/logout")}:
        return True
    if module == "appuser" and userid:
        return read and path in {"appuser", f"appuser/{userid}"}
    if module == "appgroupuser":
        return read and path.lower() == f"appgroupuser/{role}"
    if module == "appotor":
        return read and path.lower() == f"appotor/by-kdgroup/{role}"
    if role not in OPERATIONS | {"dealer"}:
        return False
    if module in REFERENCE or module.startswith("jns"):
        return read
    if module == "hitung-tarif":
        return (role in OPERATIONS and (read or method == "POST")) or (
            role == "dealer" and read and path == "hitung-tarif/kendaraan"
        )
    if module == "simeri":
        return read and role in REGISTRATION | POLICE | {"dealer"}
    if module == "ketetapan" and method == "DELETE":
        return role in ASSESSMENT
    if module == "pembayaran":
        return role in PAYMENT or (read and role in POLICE | {"jr", "adminjr", "bapenda"})
    if module == "surat-teguran":
        return role in COLLECTION
    if module == "ketetapan" and method == "POST" and path.endswith(("/hitung_denda", "/hitung_denda_pkb", "/hitung_denda_swd")):
        return role in ASSESSMENT | PAYMENT | POLICE | {"jr", "adminjr"}
    if module == "ketetapan":
        return role in ASSESSMENT or (read and role in PAYMENT | POLICE | {"jr", "adminjr", "bapenda", "penagihan"})
    if module.startswith("rpt") or module == "report":
        return role in REPORT
    if module == "masterhistory":
        return read and role in HISTORY
    if module in {"masterwpdata", "masterktp", "masterbadan"}:
        if role in POLICE:
            return read or (path == "masterktp" and method == "POST")
        return role in REGISTRATION and method != "DELETE"
    if module == "masterpegawai":
        return read and role in REPORT | PAYMENT | COLLECTION | ASSESSMENT
    if module in {"masterjabttd", "masterbendahara", "masterkaupt"}:
        return read and role in OPERATIONS
    if module in {"tax-relief", "targetpendapatan"}:
        return read and role in OPERATIONS
    return False


def plate(value: str) -> str:
    normalized = value.replace(" ", "").upper()
    if not value.isascii() or not re.fullmatch(r"[A-Z]{1,2}[0-9]{1,4}[A-Z]{0,3}", normalized):
        raise HTTPException(422, "Format nomor polisi tidak valid.")
    return normalized


class RequestWindow(Base):
    __tablename__ = "app_request_window"
    key = Column(String(64), primary_key=True)
    deadline = Column(BigInteger, nullable=False, index=True)
    hits = Column(Integer, nullable=False)


class RateLimit:
    """Atomic fixed windows shared by all workers of the same database."""

    def exceeded(self, key, maximum, seconds=60):
        now = int(time())
        deadline = now + seconds
        digest = sha256(repr((key, seconds)).encode()).hexdigest()
        with SessionLocal.begin() as db:
            insert = sqlite_insert if db.get_bind().dialect.name == "sqlite" else pg_insert
            stmt = insert(RequestWindow).values(key=digest, deadline=deadline, hits=1)
            expired = RequestWindow.deadline <= now
            stmt = stmt.on_conflict_do_update(
                index_elements=[RequestWindow.key],
                set_={
                    "hits": case((expired, 1), else_=RequestWindow.hits + 1),
                    "deadline": case((expired, deadline), else_=RequestWindow.deadline),
                },
            ).returning(RequestWindow.hits)
            hits = db.scalar(stmt)
            if hits == 1:
                db.execute(delete(RequestWindow).where(RequestWindow.deadline <= now))
            return hits > maximum


limits = RateLimit()
