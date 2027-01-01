from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import SessionLocal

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
):
    try:
        params: dict[str, object] = {}
        conditions = ["1=1"]
        selected_date = tanggal or akhirskp
        selected_jenis = normalize_jenis(stjnsd or jenis or jenispenerimaan)

        if selected_date:
            conditions.append("t.tglbayar::date = :tanggal")
            params["tanggal"] = selected_date

        if idbend:
            conditions.append("COALESCE(t.bendaharaid, tr.idbend) = :idbend")
            params["idbend"] = idbend

        if selected_jenis:
            conditions.append("m.stjnsd = :jenis")
            params["jenis"] = selected_jenis

        where_clause = " AND ".join(conditions)
        limit_clause = " LIMIT :limit" if limit else ""
        if limit:
            params["limit"] = limit

        if rincian:
            query = f"""
                SELECT
                    COALESCE(CAST(t.nourut AS TEXT), CAST(tr.idsts AS TEXT), '-') AS nomorbku,
                    t.tglbayar::date AS tanggalsetor,
                    COALESCE(tr.nosts, '-') AS nomorsts,
                    SUM(COALESCE(tp.jmlbayar, t.jmlbayar, tp.tarifpajak, 0)) AS jumlah,
                    COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
                    MAX(mu.nmupt) AS uptd,
                    COALESCE(MAX(tg.targetnilai), 0) AS target
                FROM transstshistory t
                INNER JOIN transpenetapan tp
                    ON tp.idkohir = t.idkohir
                    AND COALESCE(tp.nokohir, '') = COALESCE(t.nokohir, '')
                INNER JOIN masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
                INNER JOIN masterwp mw ON mw.idwp = mwd.idwp
                LEFT JOIN masterjnspendapatan m
                    ON m.idjnsd = COALESCE(mwd.idjnsd, mw.idjnsd)
                LEFT JOIN transsts tr ON tr.idsts = t.sts
                LEFT JOIN masterupt mu ON mu.idupt = tr.idupt
                LEFT JOIN targetpendapatan tg
                    ON tg.idjnsd = m.idjnsd
                    AND (EXTRACT(YEAR FROM t.tglbayar)::int = tg.tahun OR tg.tahun IS NULL)
                WHERE {where_clause}
                GROUP BY t.nourut, tr.idsts, tr.nosts, t.tglbayar::date, m.nmjnspendapatan
                ORDER BY t.tglbayar::date, t.nourut, tr.idsts, tr.nosts
                {limit_clause}
            """
        else:
            query = f"""
                SELECT
                    t.tglbayar::date AS tglbayar,
                    COALESCE(m.kdrek, '-') AS rekening,
                    COALESCE(m.nmjnspendapatan, '-') AS nmjnspendapatan,
                    COUNT(DISTINCT (tp.idkohir, tp.nokohir)) AS fisik,
                    SUM(COALESCE(tp.jmlbayar, t.jmlbayar, tp.tarifpajak, 0)) AS penerimaan,
                    MAX(mu.nmupt) AS uptd,
                    COALESCE(MAX(tg.targetnilai), 0) AS target
                FROM transstshistory t
                INNER JOIN transpenetapan tp
                    ON tp.idkohir = t.idkohir
                    AND COALESCE(tp.nokohir, '') = COALESCE(t.nokohir, '')
                INNER JOIN masterwpdata mwd ON mwd.idwpdata = tp.idwpdata
                INNER JOIN masterwp mw ON mw.idwp = mwd.idwp
                LEFT JOIN masterjnspendapatan m
                    ON m.idjnsd = COALESCE(mwd.idjnsd, mw.idjnsd)
                LEFT JOIN transsts tr ON tr.idsts = t.sts
                LEFT JOIN masterupt mu ON mu.idupt = tr.idupt
                LEFT JOIN targetpendapatan tg
                    ON tg.idjnsd = m.idjnsd
                    AND (EXTRACT(YEAR FROM t.tglbayar)::int = tg.tahun OR tg.tahun IS NULL)
                WHERE {where_clause}
                GROUP BY t.tglbayar::date, m.kdrek, m.nmjnspendapatan
                ORDER BY t.tglbayar::date, m.kdrek, m.nmjnspendapatan
                {limit_clause}
            """

        result = db.execute(text(query), params)
        return [dict(row._mapping) for row in result]

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}",
        )


