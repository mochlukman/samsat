from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal


router = APIRouter(
    prefix="/api/v1/report/induksemuatunggakan",
    tags=["rptinduksemuatunggakan"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_induksemuatunggakan_report(
    p_idbuat: int = Query(..., ge=1, description="ID pegawai pembuat/penandatangan"),
    p_idkabkota: int | None = Query(None, ge=1, description="ID Kabupaten/Kota konteks laporan; rekap mengembalikan seluruh wilayah seperti SQL Server"),
    p_idkecamatan: int | None = Query(None, description="ID Kecamatan"),
    p_idkelurahan: int | None = Query(None, description="ID Kelurahan"),
    p_kdplat: str | None = Query(None, min_length=1, max_length=1, description="Filter TNK plat: H/K/M"),
    p_idmerk: int | None = Query(None, description="Filter ID Merk kendaraan"),
    p_roda: int | None = Query(None, description="Filter roda: 2 atau 4"),
    p_jnskendid: str | None = Query(None, description="Filter jenis kendaraan"),
    p_bln: int = Query(0, ge=0, le=12, description="Nomor bulan; 0 sampai bulan berjalan"),
    p_thn: int = Query(..., ge=1900, le=9999, description="Tahun laporan"),
    db: Session = Depends(get_db),
):
    try:
        result = db.execute(
            text("""
                SELECT *
                FROM public.sp_induk_semuatunggakan(
                    :p_idbuat,
                    :p_idkabkota,
                    :p_idkecamatan,
                    :p_idkelurahan,
                    :p_kdplat,
                    :p_idmerk,
                    :p_roda,
                    :p_jnskendid,
                    :p_bln,
                    :p_thn
                )
            """),
            {
                "p_idbuat": p_idbuat,
                "p_idkabkota": p_idkabkota,
                "p_idkecamatan": p_idkecamatan,
                "p_idkelurahan": p_idkelurahan,
                "p_kdplat": p_kdplat,
                "p_idmerk": p_idmerk,
                "p_roda": p_roda,
                "p_jnskendid": p_jnskendid,
                "p_bln": p_bln,
                "p_thn": p_thn,
            },
        )
        return [dict(row) for row in result.mappings().all()]
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database Error: {str(e)}")
