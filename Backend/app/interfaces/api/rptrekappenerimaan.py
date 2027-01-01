from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal

router = APIRouter(
    prefix="/api/v1/report/rekappenerimaan",
    tags=["rptrekappenerimaan"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def as_text(value: object | None) -> str:
    if value is None:
        return ""
    return str(value)


def fetch_report_rows(db: Session, query: str, params: dict) -> list[dict]:
    try:
        result = db.execute(text(query), params)
        rows = [dict(row._mapping) for row in result]
        db.commit()
        return rows
    except Exception:
        db.rollback()
        raise


@router.get("/")
def get_rekappenerimaan_report(
    p_idtahu: str | None = Query(None, description="Parameter tahun untuk function"),
    p_idpegawai: int | None = Query(None, description="Parameter pegawai untuk function"),
    p_badan: str | None = Query(None, description="Parameter nama badan/header laporan"),
    p_pemda: str | None = Query(None, description="Parameter nama pemda/header laporan"),
    p_alamat: str | None = Query(None, description="Parameter alamat/header laporan"),
    p_telepon: str | None = Query(None, description="Parameter telepon/header laporan"),
    p_kota: str | None = Query(None, description="Parameter kota/header laporan"),
    p_harini: datetime | None = Query(None, description="Parameter tanggal cetak/header laporan"),
    p_cek: str | None = Query(None, min_length=1, max_length=1, description="Parameter cek untuk function"),
    db: Session = Depends(get_db),
):
    try:
        params = {
            "p_idtahu": as_text(p_idtahu),
            "p_idpegawai": p_idpegawai,
            "p_badan": as_text(p_badan),
            "p_pemda": as_text(p_pemda),
            "p_alamat": as_text(p_alamat),
            "p_telepon": as_text(p_telepon),
            "p_kota": as_text(p_kota),
            "p_harini": p_harini or datetime.now(),
            "p_cek": as_text(p_cek),
        }

        query = """
            SELECT *
            FROM public.sp_rekappenerimaan(
                :p_idtahu,
                :p_idpegawai,
                :p_badan,
                :p_pemda,
                :p_alamat,
                :p_telepon,
                :p_kota,
                :p_harini,
                :p_cek
            )
        """

        return fetch_report_rows(db, query, params)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


@router.get("/hari")
def get_rekappenerimaan_hari_report(
    p_idtahu: str | None = Query(None, description="Parameter tahun/ops untuk function"),
    p_idpegawai: int | None = Query(None, description="Parameter pegawai untuk function"),
    p_badan: str | None = Query(None, description="Parameter nama badan/header laporan"),
    p_pemda: str | None = Query(None, description="Parameter nama pemda/header laporan"),
    p_alamat: str | None = Query(None, description="Parameter alamat/header laporan"),
    p_telepon: str | None = Query(None, description="Parameter telepon/header laporan"),
    p_kota: str | None = Query(None, description="Parameter kota/header laporan"),
    p_harini: datetime | None = Query(None, description="Parameter tanggal cetak/header laporan"),
    p_cek: str | None = Query(None, min_length=1, max_length=1, description="Parameter cek untuk function"),
    db: Session = Depends(get_db),
):
    try:
        params = {
            "p_idtahu": as_text(p_idtahu),
            "p_idpegawai": p_idpegawai,
            "p_badan": as_text(p_badan),
            "p_pemda": as_text(p_pemda),
            "p_alamat": as_text(p_alamat),
            "p_telepon": as_text(p_telepon),
            "p_kota": as_text(p_kota),
            "p_harini": p_harini or datetime.now(),
            "p_cek": as_text(p_cek),
        }

        query = """
            SELECT *
            FROM public.sp_rekap_hari(
                :p_idtahu,
                :p_idpegawai,
                :p_badan,
                :p_pemda,
                :p_alamat,
                :p_telepon,
                :p_kota,
                :p_harini,
                :p_cek
            )
        """

        return fetch_report_rows(db, query, params)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


@router.get("/bulan")
def get_rekappenerimaan_bulan_report(
    p_idtahu: str | None = Query(None, description="Parameter tahun/ops untuk function"),
    p_idpegawai: int | None = Query(None, description="Parameter pegawai untuk function"),
    p_badan: str | None = Query(None, description="Parameter nama badan/header laporan"),
    p_pemda: str | None = Query(None, description="Parameter nama pemda/header laporan"),
    p_alamat: str | None = Query(None, description="Parameter alamat/header laporan/channel"),
    p_telepon: str | None = Query(None, description="Parameter telepon/header laporan"),
    p_kota: str | None = Query(None, description="Parameter kota/header laporan"),
    p_harini: datetime | None = Query(None, description="Parameter tanggal dalam bulan laporan"),
    p_cek: str | None = Query(None, min_length=1, max_length=1, description="Mode laporan: H, L, W, O"),
    db: Session = Depends(get_db),
):
    try:
        params = {
            "p_idtahu": as_text(p_idtahu),
            "p_idpegawai": p_idpegawai,
            "p_badan": as_text(p_badan),
            "p_pemda": as_text(p_pemda),
            "p_alamat": as_text(p_alamat),
            "p_telepon": as_text(p_telepon),
            "p_kota": as_text(p_kota),
            "p_harini": p_harini or datetime.now(),
            "p_cek": as_text(p_cek),
        }

        query = """
            SELECT *
            FROM public.sp_rekap_bln(
                :p_idtahu,
                :p_idpegawai,
                :p_badan,
                :p_pemda,
                :p_alamat,
                :p_telepon,
                :p_kota,
                :p_harini,
                :p_cek
            )
        """

        return fetch_report_rows(db, query, params)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


@router.get("/fisik")
def get_rekappenerimaan_fisik_report(
    p_idtahu: str | None = Query(None, description="Parameter tahun/ops untuk function"),
    p_idpegawai: int | None = Query(None, description="Parameter pegawai untuk function"),
    p_badan: str | None = Query(None, description="Parameter nama badan/header laporan"),
    p_pemda: str | None = Query(None, description="Parameter nama pemda/header laporan"),
    p_alamat: str | None = Query(None, description="Parameter alamat/header laporan"),
    p_telepon: str | None = Query(None, description="Parameter telepon/header laporan"),
    p_kota: str | None = Query(None, description="Parameter kota/header laporan"),
    p_harini: datetime | None = Query(None, description="Parameter tanggal dalam tahun laporan"),
    p_cek: str = Query("B", min_length=1, max_length=1, description="Mode laporan fisik: B, K, M"),
    db: Session = Depends(get_db),
):
    mode = p_cek.upper()
    function_by_mode = {
        "B": "public.sp_rekap_fisik_b",
        "K": "public.sp_rekap_fisik_k",
        "M": "public.sp_rekap_fisik_m",
    }
    function_name = function_by_mode.get(mode)
    if function_name is None:
        raise HTTPException(
            status_code=400,
            detail="p_cek untuk report fisik harus B, K, atau M",
        )

    try:
        params = {
            "p_idtahu": as_text(p_idtahu),
            "p_idpegawai": p_idpegawai,
            "p_badan": as_text(p_badan),
            "p_pemda": as_text(p_pemda),
            "p_alamat": as_text(p_alamat),
            "p_telepon": as_text(p_telepon),
            "p_kota": as_text(p_kota),
            "p_harini": p_harini or datetime.now(),
            "p_cek": mode,
        }

        query = f"""
            SELECT *
            FROM {function_name}(
                :p_idtahu,
                :p_idpegawai,
                :p_badan,
                :p_pemda,
                :p_alamat,
                :p_telepon,
                :p_kota,
                :p_harini,
                :p_cek
            )
        """

        return fetch_report_rows(db, query, params)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


@router.get("/reg")
def get_rekappenerimaan_reg_report(
    p_idtahu: str | None = Query(None, description="Parameter tahun/ops untuk function"),
    p_idpegawai: int | None = Query(None, description="Parameter pegawai untuk function"),
    p_badan: str | None = Query(None, description="Parameter nama badan/header laporan"),
    p_pemda: str | None = Query(None, description="Parameter nama pemda/header laporan"),
    p_alamat: str | None = Query(None, description="Parameter alamat/header laporan"),
    p_telepon: str | None = Query(None, description="Parameter telepon/header laporan"),
    p_kota: str | None = Query(None, description="Parameter kota/header laporan"),
    p_harini: datetime | None = Query(None, description="Parameter tanggal dalam tahun laporan"),
    p_cek: str = Query("B", min_length=1, max_length=1, description="Mode laporan reg: B, E"),
    db: Session = Depends(get_db),
):
    mode = p_cek.upper()
    function_by_mode = {
        "B": "public.sp_rekap_reg_b",
        "E": "public.sp_rekap_reg_e",
    }
    function_name = function_by_mode.get(mode)
    if function_name is None:
        raise HTTPException(
            status_code=400,
            detail="p_cek untuk report reg harus B atau E",
        )

    try:
        params = {
            "p_idtahu": as_text(p_idtahu),
            "p_idpegawai": p_idpegawai,
            "p_badan": as_text(p_badan),
            "p_pemda": as_text(p_pemda),
            "p_alamat": as_text(p_alamat),
            "p_telepon": as_text(p_telepon),
            "p_kota": as_text(p_kota),
            "p_harini": p_harini or datetime.now(),
            "p_cek": mode,
        }

        query = f"""
            SELECT *
            FROM {function_name}(
                :p_idtahu,
                :p_idpegawai,
                :p_badan,
                :p_pemda,
                :p_alamat,
                :p_telepon,
                :p_kota,
                :p_harini,
                :p_cek
            )
        """

        return fetch_report_rows(db, query, params)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


@router.get("/baru")
def get_rekappenerimaan_baru_report(
    p_idtahu: str | None = Query(None, description="Parameter tahun/ops untuk function"),
    p_idpegawai: int | None = Query(None, description="Parameter pegawai untuk function"),
    p_badan: str | None = Query(None, description="Parameter nama badan/header laporan"),
    p_pemda: str | None = Query(None, description="Parameter nama pemda/header laporan"),
    p_alamat: str | None = Query(None, description="Parameter alamat/header laporan"),
    p_telepon: str | None = Query(None, description="Parameter telepon/header laporan"),
    p_kota: str | None = Query(None, description="Parameter kota/header laporan"),
    p_harini: datetime | None = Query(None, description="Parameter tanggal dalam tahun laporan"),
    p_cek: str | None = Query(None, min_length=1, max_length=1, description="Parameter cek untuk function"),
    db: Session = Depends(get_db),
):
    try:
        params = {
            "p_idtahu": as_text(p_idtahu),
            "p_idpegawai": p_idpegawai,
            "p_badan": as_text(p_badan),
            "p_pemda": as_text(p_pemda),
            "p_alamat": as_text(p_alamat),
            "p_telepon": as_text(p_telepon),
            "p_kota": as_text(p_kota),
            "p_harini": p_harini or datetime.now(),
            "p_cek": as_text(p_cek),
        }

        query = """
            SELECT *
            FROM public.sp_rekap_baru(
                :p_idtahu,
                :p_idpegawai,
                :p_badan,
                :p_pemda,
                :p_alamat,
                :p_telepon,
                :p_kota,
                :p_harini,
                :p_cek
            )
        """

        return fetch_report_rows(db, query, params)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


@router.get("/skpd")
def get_rekappenerimaan_skpd_report(
    p_idtahu: str | None = Query(None, description="Parameter tahun/ops untuk function"),
    p_idpegawai: int | None = Query(None, description="Parameter pegawai untuk function"),
    p_badan: str | None = Query(None, description="Parameter nama badan/header laporan"),
    p_pemda: str | None = Query(None, description="Parameter nama pemda/header laporan"),
    p_alamat: str | None = Query(None, description="Parameter alamat/header laporan"),
    p_telepon: str | None = Query(None, description="Parameter telepon/header laporan"),
    p_kota: str | None = Query(None, description="Parameter kota/header laporan"),
    p_awal: str = Query(..., min_length=1, max_length=10, description="Nomor awal SKPD"),
    p_akhir: str = Query(..., min_length=1, max_length=10, description="Nomor akhir SKPD"),
    db: Session = Depends(get_db),
):
    try:
        params = {
            "p_idtahu": as_text(p_idtahu),
            "p_idpegawai": p_idpegawai,
            "p_badan": as_text(p_badan),
            "p_pemda": as_text(p_pemda),
            "p_alamat": as_text(p_alamat),
            "p_telepon": as_text(p_telepon),
            "p_kota": as_text(p_kota),
            "p_awal": p_awal,
            "p_akhir": p_akhir,
        }

        query = """
            SELECT *
            FROM public.sp_rekap_skpd(
                :p_idtahu,
                :p_idpegawai,
                :p_badan,
                :p_pemda,
                :p_alamat,
                :p_telepon,
                :p_kota,
                :p_awal,
                :p_akhir
            )
        """

        return fetch_report_rows(db, query, params)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


@router.get("/wjb-pajak")
def get_wjb_pajak_report(
    p_idbuat: str = Query(..., min_length=1, max_length=20, description="ID pegawai pembuat laporan"),
    p_np: str = Query(..., min_length=1, max_length=30, description="Nomor wajib pajak/objek badan"),
    db: Session = Depends(get_db),
):
    try:
        query = """
            SELECT *
            FROM public.sp_wjb_pajak(:p_idbuat, :p_np)
        """

        return fetch_report_rows(
            db,
            query,
            {
                "p_idbuat": p_idbuat,
                "p_np": p_np,
            },
        )

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


@router.get("/tgk")
def get_lh_pbkp_tgk_report(
    p_idtahu: str | None = Query(None, description="Parameter tahun/ops untuk function"),
    p_idpegawai: int | None = Query(None, description="Parameter pegawai bendahara untuk function"),
    p_badan: str | None = Query(None, description="Parameter nama badan/header laporan"),
    p_pemda: str | None = Query(None, description="Parameter nama pemda/header laporan"),
    p_alamat: str | None = Query(None, description="Parameter alamat/header laporan"),
    p_telepon: str | None = Query(None, description="Parameter telepon/header laporan"),
    p_kota: str | None = Query(None, description="Parameter kota/header laporan"),
    p_harini: datetime | None = Query(None, description="Parameter tanggal laporan"),
    p_cek: str | None = Query(None, min_length=1, max_length=1, description="Parameter cek untuk function"),
    db: Session = Depends(get_db),
):
    try:
        params = {
            "p_idtahu": as_text(p_idtahu),
            "p_idpegawai": p_idpegawai,
            "p_badan": as_text(p_badan),
            "p_pemda": as_text(p_pemda),
            "p_alamat": as_text(p_alamat),
            "p_telepon": as_text(p_telepon),
            "p_kota": as_text(p_kota),
            "p_harini": p_harini or datetime.now(),
            "p_cek": as_text(p_cek),
        }

        query = """
            SELECT *
            FROM public.sp_lh_pbkp_tgk(
                :p_idtahu,
                :p_idpegawai,
                :p_badan,
                :p_pemda,
                :p_alamat,
                :p_telepon,
                :p_kota,
                :p_harini,
                :p_cek
            )
        """

        return fetch_report_rows(db, query, params)

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )
