from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import report_area

router = APIRouter(
    prefix="/api/v1/report/mutasimasuk",
    tags=["rptmutasimasuk"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_mutasimasuk_report(
    p_idbuat: int = Query(..., ge=1, description="ID pegawai pembuat/penandatangan"),
    p_thn: str = Query(..., min_length=4, max_length=4, pattern=r"^\d{4}$", description="Tahun laporan"),
    p_bln: str = Query("0", pattern=r"^(0|[1-9]|1[0-2])$", description="Nomor bulan; 0 untuk setahun"),
    p_idkabkota: int | None = Query(None, description="ID Kabupaten/Kota"),
    p_idkecamatan: int | None = Query(None, description="ID Kecamatan"),
    p_idkelurahan: int | None = Query(None, description="ID Kelurahan"),
    p_kdplat: str | None = Query(None, min_length=1, max_length=1, pattern=r"^[HKM]$", description="Filter TNK plat: H/K/M (NULL=semua)"),
    p_idmerk: int | None = Query(None, description="Filter ID Merk kendaraan (NULL=semua)"),
    p_roda: int | None = Query(None, description="Filter roda: 2 atau 4 (NULL=semua)"),
    p_jnskendid: str | None = Query(None, description="Filter jenis kendaraan (NULL=semua)"),
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db),
):
    p_idkabkota = report_area(user, p_idkabkota, induk=True)
    try:
        result = db.execute(
            text("""
                SELECT *
                FROM public.sp_induk_masuk(
                    :p_thn,
                    :p_idbuat,
                    :p_bln,
                    :p_idkabkota,
                    :p_idkecamatan,
                    :p_idkelurahan,
                    :p_kdplat,
                    :p_idmerk,
                    :p_roda,
                    :p_jnskendid
                )
            """),
            {
                "p_idbuat": p_idbuat,
                "p_thn": p_thn,
                "p_bln": p_bln,
                "p_idkabkota": p_idkabkota,
                "p_idkecamatan": p_idkecamatan,
                "p_idkelurahan": p_idkelurahan,
                "p_kdplat": p_kdplat,
                "p_idmerk": p_idmerk,
                "p_roda": p_roda,
                "p_jnskendid": p_jnskendid,
            },
        )
        return [dict(row) for row in result.mappings().all()]

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database Error: {str(e)}")
