from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import report_area

router = APIRouter(
    prefix="/api/v1/report/daftarskp",
    tags=["rptdaftarskp"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def normalize_report(value: str | None) -> str | None:
    if not value:
        return None

    normalized = value.strip().lower()
    mapping = {
        "penetapan": "penetapan",
        "daftar penetapan": "penetapan",
        "pembayaran": "pembayaran",
        "bayar": "pembayaran",
        "tunggakan": "tunggakan",
        "blanko": "blanko",
        "blanko batal": "blanko",
        "batal": "blanko",
    }
    return mapping.get(normalized, normalized)


def normalize_periode(value: str | None) -> str | None:
    if not value:
        return None

    normalized = value.strip().lower()
    mapping = {
        "harian": "harian",
        "bulanan": "bulanan",
        "monthly": "bulanan",
        "daily": "harian",
    }
    return mapping.get(normalized, normalized)


@router.get("/")
def get_daftarskp_report(
    laporan: str | None = Query(None, description="Jenis laporan: Penetapan, Pembayaran, Tunggakan, Blanko Batal"),
    periode: str | None = Query(None, description="Periode: Harian atau Bulanan"),
    tanggal: date | None = Query(None, description="Tanggal untuk periode Harian"),
    bulan: int | None = Query(None, ge=1, le=12, description="Bulan untuk periode Bulanan"),
    tahun: int | None = Query(None, description="Tahun untuk periode Bulanan"),
    idkabkota: int | None = Query(None, ge=1, description="ID kabupaten/kota"),
    idupt: int | None = Query(None, ge=1, description="ID UPT/wilayah"),
    wilayah: str | None = Query(None, description="Filter wilayah"),
    idpegawai: int | None = Query(None, ge=1, description="ID pegawai penandatangan"),
    penandatangan: str | None = Query(None, description="Penandatangan"),
    limit: int | None = Query(None, ge=1, le=5000, description="Jumlah data"),
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db),
):
    idkabkota = report_area(user, idkabkota, induk=False)
    try:
        selected_report = normalize_report(laporan)
        selected_periode = normalize_periode(periode)
        functions = {
            "penetapan": "sp_daftarskp_penetapan",
            "pembayaran": "sp_daftarskp_pembayaran",
            "tunggakan": "sp_daftarskp_tunggakan",
            "blanko": "sp_daftarskp_blanko",
        }
        if not selected_report:
            raise HTTPException(status_code=400, detail="Parameter 'laporan' wajib diisi")
        if selected_report not in functions:
            raise HTTPException(status_code=400, detail="Jenis laporan tidak dikenal")
        if selected_periode == "harian":
            if not tanggal:
                raise HTTPException(status_code=400, detail="Parameter 'tanggal' wajib untuk periode Harian")
        elif selected_periode == "bulanan":
            if not bulan or not tahun:
                raise HTTPException(status_code=400, detail="Parameter 'bulan' dan 'tahun' wajib untuk periode Bulanan")
        else:
            raise HTTPException(status_code=400, detail="Periode harus 'Harian' atau 'Bulanan'.")

        # Function names come exclusively from this fixed mapping, never user SQL.
        function_name = functions[selected_report]
        result = db.execute(
            text(f"""
                SELECT * FROM public.{function_name}(
                    CAST(:periode AS text),
                    CAST(:tanggal AS date),
                    CAST(:bulan AS integer),
                    CAST(:tahun AS integer),
                    CAST(:idkabkota AS bigint),
                    CAST(:idupt AS bigint),
                    CAST(:wilayah AS text),
                    CAST(:limit AS integer)
                )
            """),
            {
                "periode": selected_periode,
                "tanggal": tanggal,
                "bulan": bulan,
                "tahun": tahun,
                "idkabkota": idkabkota or None,
                "idupt": idupt or None,
                "wilayah": f"%{wilayah}%" if wilayah else None,
                "limit": limit or None,
            },
        )
        # Signatory parameters remain presentation-only, as before.
        return [dict(row) for row in result.mappings().all()]

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database Error: {str(e)}")


@router.get("/db")
def get_daftarskp_report_db(
    laporan: str | None = Query(None, description="Jenis laporan: Penetapan, Pembayaran, Tunggakan, Blanko Batal"),
    periode: str | None = Query(None, description="Periode: Harian atau Bulanan"),
    tanggal: date | None = Query(None, description="Tanggal untuk periode Harian"),
    bulan: int | None = Query(None, ge=1, le=12, description="Bulan untuk periode Bulanan"),
    tahun: int | None = Query(None, description="Tahun untuk periode Bulanan"),
    idkabkota: int | None = Query(None, ge=1, description="ID kabupaten/kota"),
    idupt: int | None = Query(None, ge=1, description="ID UPT/wilayah"),
    wilayah: str | None = Query(None, description="Filter wilayah"),
    idpegawai: int | None = Query(None, ge=1, description="ID pegawai penandatangan"),
    penandatangan: str | None = Query(None, description="Penandatangan"),
    limit: int | None = Query(None, ge=1, le=5000, description="Jumlah data"),
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db),
):
    return get_daftarskp_report(
        laporan=laporan,
        periode=periode,
        tanggal=tanggal,
        bulan=bulan,
        tahun=tahun,
        idkabkota=idkabkota,
        idupt=idupt,
        wilayah=wilayah,
        idpegawai=idpegawai,
        penandatangan=penandatangan,
        limit=limit,
        user=user,
        db=db,
    )
