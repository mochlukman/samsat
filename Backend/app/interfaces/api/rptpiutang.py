from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal

router = APIRouter(prefix="/api/v1/report/piutang", tags=["rptpiutang"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_piutang_report(
    tanggal: date = Query(..., description="Tanggal posisi piutang"),
    jenis: Literal["rekapitulasi", "rincian"] = Query("rekapitulasi"),
    kendaraan: Literal["semua", "umum_pribadi", "mobil_bus", "mobil_beban", "sepeda_motor", "alat_berat"] = Query("semua"),
    idkabkota: int | None = Query(None, ge=1),
    db: Session = Depends(get_db),
):
    categories = {
        "semua": None,
        "umum_pribadi": "A",
        "mobil_bus": "B",
        "mobil_beban": "C",
        "sepeda_motor": "D",
        "alat_berat": "E",
    }
    function_name = "sp_piutang_rincian" if jenis == "rincian" else "sp_piutang_rekapitulasi"
    try:
        result = db.execute(
            text(f"""
                SELECT * FROM public.{function_name}(
                    CAST(:tanggal AS date),
                    CAST(:idkabkota AS bigint),
                    CAST(:katid AS text)
                )
            """),
            {"tanggal": tanggal, "idkabkota": idkabkota, "katid": categories[kendaraan]},
        )
        return [dict(row) for row in result.mappings().all()]
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Database Error: {str(exc)}") from exc
