from app.interfaces.api.periode_induk import periode_induk
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from datetime import date
from app.core.database import SessionLocal
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import report_area

router = APIRouter(
    prefix="/api/v1/report/ranmorbaru",
    tags=["rptranmorbaru"]
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_ranmorbaru_report(    
    tgldaftar: date | None = Query(None, description="Tanggal Pendaftaran Kendaraan"),
    jnskendid: str | None = Query(None, description="Filter jenis kendaraan"),
    roda: int | None = Query(None, description="Filter jumlah roda (Roda 2 atau Roda 4)"),
    idkabkota: int | None = Query(None, description="Filter wilayah"),
    limit: int | None = Query(None, description="Jumlah data"),
    user=Depends(get_current_appuser),
    rentang: tuple = Depends(periode_induk),
    idkecamatan: int | None = Query(None, ge=1),
    idkelurahan: int | None = Query(None, ge=1),
    db: Session = Depends(get_db)
):
    idkabkota = report_area(user, idkabkota, induk=True)

    try:

        result = db.execute(
            text("""
                SELECT * FROM public.sp_ranmorbaru_periode(
                    CAST(:tgldaftar AS date),
                    CAST(:jnskendid AS text),
                    CAST(:roda AS integer),
                    CAST(:idkabkota AS bigint),
                    CAST(:limit AS integer),
                    CAST(:mulai AS date), CAST(:sampai AS date),
                    CAST(:idkecamatan AS bigint), CAST(:idkelurahan AS bigint)
                )
            """),
            {
                "mulai": rentang[0], "sampai": rentang[1],
                "idkecamatan": idkecamatan, "idkelurahan": idkelurahan,
                "tgldaftar": tgldaftar or None,
                "jnskendid": jnskendid or None,
                "roda": roda,
                "idkabkota": idkabkota or None,
                "limit": limit,
            },
        )
        return [dict(row) for row in result.mappings().all()]

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}"
        )
