from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal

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
    db: Session = Depends(get_db),
):
    try:
        params: dict[str, object] = {}
        conditions = ["1=1"]

        selected_report = normalize_report(laporan)
        selected_periode = normalize_periode(periode)

        if not selected_report:
            raise HTTPException(status_code=400, detail="Parameter 'laporan' wajib diisi")

        if selected_report == "penetapan":
            date_field = "tp.tglpenetapan"
            payment_expression = "COALESCE(tp.jmlbayar, 0)"
            remaining_expression = "GREATEST(COALESCE(tp.tarifpajak, 0) + COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) - COALESCE(tp.jmlbayar, 0), 0)"
        elif selected_report == "pembayaran":
            date_field = "tp.tglbayar"
            conditions.append("UPPER(TRIM(COALESCE(tp.statbayar, ''))) IN ('Y', '1')")
            payment_expression = "COALESCE(tp.jmlbayar, COALESCE(tp.tarifpajak, 0) + COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0))"
            remaining_expression = "0"
        elif selected_report == "tunggakan":
            date_field = "tp.tgljatuhtempo"
            conditions.append("UPPER(TRIM(COALESCE(tp.statbayar, ''))) IN ('N', '0')")
            payment_expression = "COALESCE(tp.jmlbayar, 0)"
            remaining_expression = "GREATEST(COALESCE(tp.tarifpajak, 0) + COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) - COALESCE(tp.jmlbayar, 0), 0)"
        elif selected_report == "blanko":
            date_field = "tp.tglpenetapan"
            conditions.append("(tp.status = 'B' OR tp.status ILIKE '%batal%')")
            payment_expression = "COALESCE(tp.jmlbayar, 0)"
            remaining_expression = "GREATEST(COALESCE(tp.tarifpajak, 0) + COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) - COALESCE(tp.jmlbayar, 0), 0)"
        else:
            raise HTTPException(status_code=400, detail="Jenis laporan tidak dikenal")

        if selected_periode == "harian":
            if not tanggal:
                raise HTTPException(status_code=400, detail="Parameter 'tanggal' wajib untuk periode Harian")
            params["tanggal"] = tanggal
            conditions.append(f"{date_field}::date = :tanggal")
        elif selected_periode == "bulanan":
            if not bulan or not tahun:
                raise HTTPException(status_code=400, detail="Parameter 'bulan' dan 'tahun' wajib untuk periode Bulanan")
            params["bulan"] = int(bulan)
            params["tahun"] = int(tahun)
            conditions.append(f"EXTRACT(MONTH FROM {date_field})::int = :bulan")
            conditions.append(f"EXTRACT(YEAR FROM {date_field})::int = :tahun")
        else:
            raise HTTPException(status_code=400, detail="Periode harus 'Harian' atau 'Bulanan'.")

        if idkabkota:
            params["idkabkota"] = idkabkota
            conditions.append("mu.idkabkota = :idkabkota")
        elif idupt:
            params["idupt"] = idupt
            conditions.append("tdk.idupt = :idupt")
        elif wilayah:
            params["wilayah"] = f"%{wilayah}%"
            conditions.append("COALESCE(mu.nmupt, '-') ILIKE :wilayah")

        # `penandatangan` is accepted for the UI contract, but no dedicated table/field is
        # available in the current report schema, so it remains a non-filtering parameter here.

        where_clause = " AND ".join(conditions)
        limit_clause = " LIMIT :limit" if limit else ""
        if limit:
            params["limit"] = limit

        query = f"""
            SELECT
                tp.idpenetapan,
                tp.tglpenetapan::date AS tglpenetapan,
                tp.tglbayar::date AS tglbayar,
                COALESCE(tp.nokohir, tdk.kohirinfo, tp.idpenetapan::text) AS noskp,
                COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
                CONCAT_WS(' ', COALESCE(m.nmjnspendapatan, ''),
                    COALESCE(jk.jnskend, ''), COALESCE(jm.model, ''),
                    CASE WHEN jmil.milik IS NULL THEN '' ELSE '(' || jmil.milik || ')' END
                ) AS kategori,
                CASE WHEN COALESCE(jm.kdranmor, '') IN ('2', '3', '23')
                    OR COALESCE(jm.model, '') ILIKE '%sepeda motor%'
                    THEN '2 dan 3' ELSE '4' END AS kelompok_roda,
                COALESCE(mw.namapemilik, mw.namabadan, '-') AS namapemilik,
                COALESCE(mw.alamat, '-') AS alamat,
                COALESCE(mw.merk, '-') AS merk,
                COALESCE(mw.tipe, '-') AS tipe,
                COALESCE(mw.kodepolisi, mw.nopollama, '-') AS kodepolisi,
                tp.masaawal AS awalskp,
                tp.masaakhir AS akhirskp,
                COALESCE(tp.tarifpajak, 0) AS ketetapan,
                COALESCE(tp.denda, 0) + COALESCE(tp.kenaikan, 0) AS denda,
                {payment_expression} AS pembayaran,
                {remaining_expression} AS sisa,
                COALESCE(mu.nmupt, '-') AS uptd
            FROM transpenetapan tp
            LEFT JOIN transdatakohir tdk ON tdk.idkohir = tp.idkohir
            LEFT JOIN masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
            LEFT JOIN masterwp mw ON mw.idwp = mwd.idwp
            LEFT JOIN masterjnspendapatan m ON m.idjnsd = mw.idjnsd
            LEFT JOIN jnskendaraan jk ON jk.jnskendid = mw.jnskendid
            LEFT JOIN jnsmodel jm ON jm.modelid = mw.modelid
            LEFT JOIN jnsmilik jmil ON jmil.kdmilik = mw.kdmilik
            LEFT JOIN masterupt mu ON mu.idupt = tdk.idupt
            WHERE {where_clause}
            ORDER BY kelompok_roda, kategori, {date_field}, tp.idpenetapan
            {limit_clause}
        """

        result = db.execute(text(query), params)
        return [dict(row._mapping) for row in result]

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
        db=db,
    )
