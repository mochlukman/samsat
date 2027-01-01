import os
import re
from datetime import date, datetime
from zoneinfo import ZoneInfo

import httpx
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.infrastructure.repositories.jasa_raharja_repository_impl import JasaRaharjaRepositoryImpl
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import region_for
from app.interfaces.api.report import get_db
from app.services import jasa_raharja as jr
from app.services.region_codes import MALUKU_UTARA_KABKOTA_CODES as CODES
from app.usecases.jasa_raharja_usecase import JasaRaharjaUseCase

router = APIRouter(prefix="/api/v1/report/jasa-raharja", tags=["Jasa Raharja"])


def get_usecase(db: Session = Depends(get_db)) -> JasaRaharjaUseCase:
    return JasaRaharjaUseCase(JasaRaharjaRepositoryImpl(db))


def scope(response: Response, user=Depends(get_current_appuser)):
    response.headers["Cache-Control"] = "no-store"
    role = user.kdgroup.strip().lower()
    if role == "adminjr":
        return None
    if role == "jr":
        return region_for(user, "idkabkota")
    raise HTTPException(403, "Akses khusus Jasa Raharja.")


def urls():
    return [os.getenv(key, "") for key in ("JR_SEND_URL", "JR_UPDATE_URL")]


def configured(code):
    return bool(re.fullmatch(r"\d{6}", os.getenv(f"JR_SAMSAT_{code}", ""))) and all(
        url.startswith("https://") for url in urls()
    )


@router.get("/options")
def options(area=Depends(scope), uc: JasaRaharjaUseCase = Depends(get_usecase)):
    regions = []
    for region in uc.get_options(area):
        code = CODES.get(str(region["id"]))
        if code:
            regions.append(dict(**region, kode=code, kirim=configured(code)))
    return dict(wilayah=regions, admin=area is None)


def selection(tanggal: date, idkabkota: int, idbend: int | None = None,
              area=Depends(scope), uc: JasaRaharjaUseCase = Depends(get_usecase)):
    if area is not None and area != idkabkota:
        raise HTTPException(403, "Wilayah tidak sesuai dengan akun.")
    if tanggal > datetime.now(ZoneInfo("Asia/Jayapura")).date():
        raise HTTPException(422, "Tanggal melebihi hari ini.")
    code = CODES.get(str(idkabkota))
    if not code:
        raise HTTPException(422, "Wilayah atau bendahara tidak valid.")
    office = os.getenv(f"JR_SAMSAT_{code}") or code + "01"
    if not re.fullmatch(r"\d{6}", office):
        raise HTTPException(503, "Kode Samsat tidak valid.")
    try:
        rows = uc.get_payments(tanggal, idkabkota, idbend)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return tanggal, code, office, rows


@router.get("/preview")
def preview(data=Depends(selection)):
    _, _, office, rows = data
    fields = ("nopol", "skp", "nama", "merk", "cc", "pokok", "denda")
    return dict(samsat=office, jumlah_kirim=len(jr.group_payments(rows, sending=True)),
                rows=[dict(golongan=jr.category(r), **{k: r[k] for k in fields})
                      for r in jr.group_payments(rows)])


@router.get("/download")
def download(data=Depends(selection)):
    day, code, office, rows = data
    try:
        content = "".join(jr.record(r, day, office) + "\r" for r in jr.group_payments(rows))
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    if not content:
        raise HTTPException(404, "Tidak ada data pembayaran.")
    return dict(filename=f"Konversi_{code}_{day:%Y%m%d}.csv", content=content)


@router.get("/history")
def history(idkabkota: int, area=Depends(scope), uc: JasaRaharjaUseCase = Depends(get_usecase)):
    if area is not None:
        raise HTTPException(403, "Riwayat khusus Admin JR.")
    return uc.get_history(idkabkota)


@router.post("/kirim")
def send(data=Depends(selection), uc: JasaRaharjaUseCase = Depends(get_usecase),
         db: Session = Depends(get_db)):
    day, code, office, rows = data
    if not configured(code):
        raise HTTPException(503, "Layanan pengiriman JR belum dikonfigurasi.")
    try:
        items = uc.prepare_submission(day, office, rows)
    except RuntimeError as error:
        raise HTTPException(503, str(error)) from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    if not items:
        raise HTTPException(404, "Tidak ada data pembayaran.")
    db.close()
    with httpx.Client(timeout=15, trust_env=False) as client:
        return jr.submit(client, urls(), items)
