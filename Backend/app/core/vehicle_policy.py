"""Vehicle actions require both a group capability and a matching menu grant."""
from datetime import date
import re

from fastapi import HTTPException

from app.core.exceptions import AccessDeniedError
from app.core.normalization import normalize_kdgroup

POLICE = {"polisi", "adminpol"}
EDITORS = POLICE | {"pendaftaran", "adminupt"}
READERS = EDITORS | {"bapenda", "jr", "adminjr", "penetapan", "penerimaan", "penagihan", "hittarif"}
BLOCK_GROUP = {"polisi": "POL", "adminpol": "POL", "adminupt": "UPT",
               "penagihan": "UPT", "administrator": "ADM"}
HISTORY = {"adminpol", "bapenda"}
PROTECTED = {
    "objekbadanno", "kodepolisi", "kodelokasi", "nopollama", "idklasifikasi",
    "stblokir", "groupblokir", "tglblokir", "keteblokir", "tglhapus", "status",
    "tglvaliduptin", "validinbyupt", "tglvalidpolin", "validinbypol",
    "tglvaliduptout", "validoutbyupt", "tglvalidpolout", "validoutbypol",
    "tglcetakstnk", "daftarstnk", "insidentil", "idkabkokta", "idkabkotaall", "lastskp", "tglskp", "awalskp", "akhirskp",
    *(f"{field}{i}" for field in ("nosah", "tglsah") for i in range(1, 5)),
}


def vehicle_menu(method, path):
    path = path.removeprefix("/api/v1/").rstrip("/")
    if path.split("/")[0] == "masterhistory":
        return "03.02."
    if not path.startswith("masterwp/") and path != "masterwp":
        return None
    action = path.split("/")[1] if "/" in path else ""
    if action == "mutasi":
        return "03.05." if method == "POST" else "03.06."
    menus = {"blokir": "03.03.", "perubahan-nopol": "03.04.", "mutasimasuk": "03.05.",
             "mutasikeluar": "03.06.", "hapus": "03.07.", "migrasi": "03.08.", "stnk": "03.09.", "pengesahan": "03.10."}
    # A shared lookup may originate from any vehicle workflow except history.
    if method == "GET" and (not action or action.isdigit()):
        return ("03.01.", "03.03.", "03.04.", "03.05.", "03.06.", "03.07.", "03.08.", "03.09.", "03.10.")
    return menus.get(action, "03.01.")


def permits_vehicle(role, method, path):
    if role == "administrator":
        return path == "masterwp" or bool(re.fullmatch(r"masterwp/(?:[0-9]+|perubahan)", path))
    if role == "dealer":
        return method == "GET" and re.fullmatch(r"masterwp(?:/[0-9]+)?", path) is not None
    if path == "masterwp":
        return role in (READERS if method == "GET" else {"adminupt", "pendaftaran"}) and method in {"GET", "POST"}
    action = path.split("/")[1]
    if action == "blokir":
        return role in BLOCK_GROUP and (method == "GET" or (method == "PATCH" and role != "penagihan"))
    if action in {"hapus", "stnk", "pengesahan", "migrasi"}:
        return False  # Rows 13–16 only use the shared vehicle GETs.
    if action == "perubahan-nopol":
        return method == "POST" and role in POLICE
    if method == "GET" and action in {"mutasimasuk", "mutasikeluar"}:
        return role in EDITORS
    if action == "mutasimasuk":
        return method == "POST" and role in POLICE
    if action == "mutasi":
        return (method == "POST" and role in POLICE) or (method == "PUT" and role in POLICE | {"adminupt"})
    if action == "mutasikeluar":
        return method == "POST" and role in POLICE | {"adminupt"}
    if method == "GET":
        return role in READERS
    return action.isdigit() and method in {"PATCH", "PUT", "DELETE"} and role in {"adminupt", "pendaftaran"}


def can_block_across_regions(user):
    # Legacy POL1 needs an assigned location even for out-of-region blocks.
    return normalize_kdgroup(user.kdgroup) == "adminpol" and bool(user.idkabkota)


def can_read_master_across_regions(user, *, block=False):
    role = normalize_kdgroup(user.kdgroup)
    if role == "administrator":
        return True
    if block:
        return can_block_across_regions(user)
    return role in {"bapenda", "dealer"}


def check_area(user, area):
    if normalize_kdgroup(user.kdgroup) != "administrator" and (not user.idkabkota or user.idkabkota != area):
        raise AccessDeniedError("Wilayah kendaraan tidak sesuai.")


def validate_vehicle(data, *, full=True):
    for key in ("namabadan", "nikpemilik"):
        if (full or key in data) and str(data.get(key) or "").strip() in {"", "-", "."}:
            raise HTTPException(422, "Nama dan NIK pemilik wajib diisi.")
    if data.get("nikpemilik") and not re.fullmatch(r"[0-9]{16}", data["nikpemilik"]):
        raise HTTPException(422, "NIK pemilik harus tepat 16 digit angka.")
    if any(data.get(k) and data[k] > date.today() for k in ("tgldaftar", "tglsah", "tglvalidpolin")):
        raise HTTPException(422, "Tanggal faktur, pendaftaran dan validasi tidak boleh melebihi hari ini.")
    if data.get("tglstnk") and data.get("sdstnk") and data["sdstnk"] < data["tglstnk"]:
        raise HTTPException(422, "Masa berlaku STNK tidak valid.")
    if "tahunbuat" in data and (data["tahunbuat"] or 0) < 1:
        raise HTTPException(422, "Tahun pembuatan tidak valid.")
    if "kendke" in data and (data["kendke"] or 0) < 1:
        raise HTTPException(422, "Kendaraan ke harus lebih dari 0.")
    for key in ("objekbadanno", "kdplat", "idjnsd", "idkecamatan", "idkelurahan", "jnskendid",
                "idmerk", "tahunbuat", "norangka", "nomesin", "warna", "alamat", "tglstnk", "sdstnk",
                "nobpkb", "nostnkb"):
        if (full or key in data) and str(data.get(key) or "").strip() in {"", "-", ".", "0"}:
            raise HTTPException(422, f"Data wajib diisi ({key}).")


def validate_location(repo, area, district, village):
    if not area or not repo.local_mutasi_code(area, area, district, village):
        raise HTTPException(422, "Kecamatan dan kelurahan harus sesuai dengan wilayah kendaraan.")
