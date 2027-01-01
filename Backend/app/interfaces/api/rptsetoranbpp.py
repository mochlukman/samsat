from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.infrastructure.orm.models import MasterBendahara, MasterPegawai
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import region_for

router = APIRouter(
    prefix="/api/v1/report/setoranbpp",
    tags=["rptsetoranbpp"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def normalize_jenis(value: str | None) -> str | None:
    if not value:
        return None

    normalized = value.strip().lower()
    mapping = {
        "provinsi": "P",
        "penerimaan_provinsi": "P",
        "opsen": "S",
        "penerimaan_opsen": "S",
        "provinsi_opsen": None,
        "semua": None,
    }
    return mapping.get(normalized, value.strip())


@router.get("/")
def get_setoranbpp_report(
    jenis: str | None = Query(None, description="Filter jenis penerimaan"),
    jenispenerimaan: str | None = Query(None, description="Alias filter jenis penerimaan dari frontend"),
    stjnsd: str | None = Query(None, description="Filter status jenis pendapatan"),
    tanggal: date | None = Query(None, description="Tanggal penerimaan"),
    akhirskp: date | None = Query(None, description="Alias tanggal penerimaan dari frontend"),
    idbend: int | None = Query(None, description="Filter bendahara"),
    rincian: bool = Query(False, description="Tampilkan rincian objek"),
    limit: int | None = Query(None, ge=1, le=5000, description="Jumlah data"),
    db: Session = Depends(get_db),
    user=Depends(get_current_appuser),
):
    own = region_for(user, "idupt")
    if own is not None:
        if not idbend or not db.scalar(
            select(MasterBendahara.idbend)
            .join(MasterPegawai, MasterPegawai.idpegawai == MasterBendahara.idpegawai)
            .where(MasterBendahara.idbend == idbend, MasterPegawai.idupt == own)
        ):
            raise HTTPException(403, "Pilih bendahara dari UPT akun.")
    try:
        selected_date = tanggal or akhirskp
        selected_jenis = normalize_jenis(stjnsd or jenis or jenispenerimaan)
        function_name = "sp_setoranbpp_rincian" if rincian else "sp_setoranbpp"
        result = db.execute(
            text(f"""
                SELECT * FROM public.{function_name}(
                    CAST(:tanggal AS date),
                    CAST(:idbend AS bigint),
                    CAST(:jenis AS text),
                    CAST(:limit AS integer)
                )
            """),
            {
                "tanggal": selected_date,
                "idbend": idbend or None,
                "jenis": selected_jenis or None,
                "limit": limit or None,
            },
        )
        return [dict(row) for row in result.mappings().all()]

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


