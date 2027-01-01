from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import report_upt

router = APIRouter(
    prefix="/api/v1/report/realisasipendapatan",
    tags=["rptrealisasipendapatan"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_realisasipendapatan_report(
    p_idtahu: str = Query("P", min_length=1, max_length=20, description="Mode ops + ID pegawai, contoh S100 atau K100"),
    p_alamat: str = Query("", description="ID UPT; kosong untuk seluruh UPT"),
    p_bln1: int = Query(..., ge=1, le=12, description="Bulan awal periode"),
    p_bln2: int = Query(..., ge=1, le=12, description="Bulan laporan/akhir periode"),
    p_thn: int = Query(..., ge=1900, le=9999, description="Tahun laporan"),
    db: Session = Depends(get_db),
    user=Depends(get_current_appuser),
):
    p_alamat = report_upt(user, p_alamat)
    if p_bln2 < p_bln1:
        raise HTTPException(status_code=400, detail="p_bln2 harus lebih besar atau sama dengan p_bln1")
    try:
        result = db.execute(
            text("""
                SELECT * FROM public.sp_realisasipendapatan(
                    :p_idtahu, :p_alamat, :p_bln1, :p_bln2, :p_thn
                )
            """),
            {
                "p_idtahu": p_idtahu,
                "p_alamat": p_alamat,
                "p_bln1": p_bln1,
                "p_bln2": p_bln2,
                "p_thn": p_thn,
            },
        )
        return [dict(row) for row in result.mappings().all()]
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database Error: {exc}") from exc
