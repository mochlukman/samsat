from app.interfaces.api.periode_induk import periode_induk
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session
from datetime import date

from app.core.database import SessionLocal
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import report_area

router = APIRouter(
    prefix="/api/v1/report/akhirpajak",
    tags=["rptakhirpajak"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_akhirpajak_report(
    p_hari: date | None = Query(None, description="Filter tanggal AkhirSKP"),
    p_idbuat: int = Query(..., ge=1, description="ID pegawai pembuat/penandatangan"),
    p_idkecamatan: int | None = Query(None, description="ID Kecamatan"),
    p_idkelurahan: int | None = Query(None, description="ID Kelurahan"),
    p_idkabkota: int | None = Query(None, description="ID Kabupaten/Kota"),
    p_kdplat: str | None = Query(None, min_length=1, max_length=1, description="Filter TNK plat: H/K/M (NULL=semua)"),
    p_idmerk: int | None = Query(None, description="Filter ID Merk kendaraan (NULL=semua)"),
    p_roda: int | None = Query(None, description="Filter roda: 2 atau 4 (NULL=semua)"),
    p_jnskendid: str | None = Query(None, description="Filter jenis kendaraan (NULL=semua)"),
    user=Depends(get_current_appuser),
    rentang: tuple = Depends(periode_induk),
    db: Session = Depends(get_db),
):
    p_idkabkota = report_area(user, p_idkabkota, induk=True)
    
    if not p_hari and not rentang[0]:
        raise HTTPException(422, "Tanggal atau periode wajib diisi")
    try:
        result = db.execute(
            text("""
                SELECT *
                FROM public.sp_induk_tglakhirpajak_periode(
                    :p_hari,
                    :p_idbuat,
                    :p_idkecamatan,
                    :p_idkelurahan,
                    :p_idkabkota,
                    :p_kdplat,
                    :p_idmerk,
                    :p_roda,
                    :p_jnskendid,
                    CAST(:mulai AS date), CAST(:sampai AS date)
                )
            """),
            {
                "mulai": rentang[0], "sampai": rentang[1],
                "p_hari": p_hari,
                "p_idbuat": p_idbuat,
                "p_idkecamatan": p_idkecamatan,
                "p_idkelurahan": p_idkelurahan,
                "p_idkabkota": p_idkabkota,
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
