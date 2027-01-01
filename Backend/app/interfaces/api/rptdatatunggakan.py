from datetime import date
from app.interfaces.api.periode_induk import periode_induk
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.core.database import SessionLocal
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import report_area

router = APIRouter(
    prefix="/api/v1/report/datatunggakan",
    tags=["rptdatatunggakan"]
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_datatunggakan_report(
    periode: int | None = Query(None, description="Batas tahun tunggakan"),
    akhirskp: str | None = Query(None, description="Alias periode dari frontend"),
    jnskendid: str | None = Query(None, description="Filter jenis kendaraan"),
    roda: int | None = Query(None, description="Filter jumlah roda (Roda 2 atau Roda 4)"),
    kodeplat: str | None = Query(None, description="Filter TNK/kode plat"),
    idmerk: int | None = Query(None, description="Filter merk kendaraan"),
    idkabkota: int | None = Query(None, description="Filter wilayah"),
    idkecamatan: int | None = Query(None, description="Filter kecamatan"),
    idkelurahan: int | None = Query(None, description="Filter kelurahan"),
    rekap: bool = Query(False, description="Tampilkan rekapitulasi"),
    limit: int | None = Query(None, description="Filter Data yang ditampilkan"),
    rentang: tuple = Depends(periode_induk),
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db)
):
    idkabkota = report_area(user, idkabkota, induk=True)
    try:
        selected_year = periode
        if selected_year is None and akhirskp:
            try:
                selected_year = int(str(akhirskp)[:4])
            except ValueError:
                selected_year = None

        sampai = rentang[1]
        if sampai is None and selected_year:
            sampai = date(selected_year + 1, 1, 1)
        function_name = "sp_datatunggakan_rekap_tnk_sampai" if rekap else "sp_datatunggakan_sampai"
        result = db.execute(
            text(f"""
                SELECT * FROM public.{function_name}(
                    CAST(:sampai AS date),
                    CAST(:jnskendid AS text),
                    CAST(:roda AS integer),
                    CAST(:kodeplat AS text),
                    CAST(:idmerk AS bigint),
                    CAST(:idkabkota AS bigint),
                    CAST(:idkecamatan AS bigint),
                    CAST(:idkelurahan AS bigint),
                    CAST(:limit AS integer)
                )
            """),
            {
                "sampai": sampai,
                "jnskendid": jnskendid or None,
                "roda": roda,
                "kodeplat": kodeplat or None,
                "idmerk": idmerk or None,
                "idkabkota": idkabkota or None,
                "idkecamatan": idkecamatan or None,
                "idkelurahan": idkelurahan or None,
                "limit": limit or None,
            },
        )
        return [dict(row) for row in result.mappings().all()]

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}"
        )
