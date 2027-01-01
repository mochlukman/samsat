from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal


router = APIRouter(
    prefix="/api/v1/report/rekapitulasi",
    tags=["rptrekapitulasi"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_rekapitulasi_report(
    bulan: int = Query(..., ge=1, le=12),
    tahun: int = Query(..., ge=2000, le=2100),
    hanya_bernilai: bool = Query(False),
    idpegawai: int | None = Query(None),
    db: Session = Depends(get_db),
):
    del idpegawai  # Penandatangan digunakan oleh pembuat PDF di frontend.

    try:
        result = db.execute(
            text("""
                SELECT * FROM public.sp_rekapitulasi(
                    CAST(:bulan AS integer),
                    CAST(:tahun AS integer),
                    CAST(:hanya_bernilai AS boolean)
                )
            """),
            {"bulan": bulan, "tahun": tahun, "hanya_bernilai": hanya_bernilai},
        )
        return [dict(row) for row in result.mappings().all()]

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(exc)}",
        ) from exc
