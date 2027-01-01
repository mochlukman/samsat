from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.core.database import SessionLocal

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
    periode: int | None = Query(None, description="Filter tahun pembuatan kendaraan"),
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
    db: Session = Depends(get_db)
):
    try:
        selected_year = periode
        if selected_year is None and akhirskp:
            try:
                selected_year = int(str(akhirskp)[:4])
            except ValueError:
                selected_year = None

        select_clause = """
        SELECT
            EXTRACT(YEAR FROM a.masaakhir)::int AS tahuntunggakan,
            COALESCE(jr.keterangan, e.jnskend, '-') AS kelompokkendaraan,
            COUNT(*) AS fisik,
            SUM(COALESCE(a.dendapkb, 0)) AS dendapkb,
            SUM(COALESCE(a.pokokpkb, 0)) AS pokokpkb,
            SUM(COALESCE(a.dendapkb, 0) + COALESCE(a.pokokpkb, 0)) AS pkb,
            SUM(COALESCE(a.pokokswd, 0)) AS swdkljj
        """ if rekap else """
        SELECT
            g.roda,
            EXTRACT(YEAR FROM a.masaakhir)::int AS tahuntunggakan,
            b.objekbadanno AS nopolisi,
            b.jnskendid,
            COALESCE(jr.keterangan, e.jnskend, '-') AS kelompokkendaraan,
            'Kendaraan ' || COALESCE(RTRIM(b.jnskendid), '') || ' ' || COALESCE(RTRIM(e.jnskend), '') AS groupjeniskend,
            b.idkabkokta,
            CASE
                WHEN b.kdplat = 'H' THEN 'Pribadi'
                WHEN b.kdplat = 'M' THEN 'Pemerintah'
                ELSE 'Umum'
            END AS tnk,
            b.namabadan AS namapemilik,
            'Kec ' || RTRIM(c.nmkecamatan) || ', ' || COALESCE(RTRIM(b.alamat),'') AS alamat,
            b.nobpkb,
            d.nmmerk AS merk,
            (SELECT namatarif FROM mastertarif m WHERE b.tipe = m.tipe AND b.tahunbuat = m.thnbuat LIMIT 1) AS tipe,
            b.tahunbuat AS tahun,
            b.telepon,
            b.notelppemilik,
            b.norangka,
            b.nomesin,
            b.warna,
            f.nama AS petugaspenagih,
            a.pokokpkb AS pokokpkb,
            a.dendapkb AS dendapkb,
            a.pokokswd AS swdkljj,
            b.sdstnk AS sdstnk,
            a.masaakhir AS pajaksd
        """

        query = """
        {select_clause}
        FROM transpenagihan a
		LEFT JOIN masterwp b
			ON a.idwp=b.idwp
        LEFT JOIN masterkecamatan c 
            ON b.idkecamatan = c.idkecamatan
		LEFT JOIN mastermerk d
			ON b.idmerk=d.idmerk
        LEFT OUTER JOIN jnskendaraan e 
			ON b.jnskendid=e.jnskendid
		LEFT OUTER JOIN masterpegawai f
			ON a.petugas=f.idpegawai
        LEFT OUTER JOIN jnsjr g
			ON e.jnsjrid=g.jnsjrid
        LEFT OUTER JOIN jnsjr jr
            ON e.jnsjrid=jr.jnsjrid
        WHERE 1=1 
        """.format(select_clause=select_clause)

        params = {}

        if selected_year:
            query += " AND EXTRACT(YEAR FROM a.masaakhir)::int <= :periode"
            params["periode"] = selected_year

        if jnskendid:
            query += " AND b.jnskendid = :jnskendid"
            params["jnskendid"] = jnskendid
            
        if roda is not None:
            query += " AND g.roda = :roda"
            params["roda"] = roda

        if kodeplat:
            query += " AND b.kdplat = :kodeplat"
            params["kodeplat"] = kodeplat

        if idmerk:
            query += " AND b.idmerk = :idmerk"
            params["idmerk"] = idmerk

        if idkabkota:
            query += " AND b.idkabkokta = :idkabkota"
            params["idkabkota"] = idkabkota

        if idkecamatan:
            query += " AND b.idkecamatan = :idkecamatan"
            params["idkecamatan"] = idkecamatan

        if idkelurahan:
            query += " AND b.idkelurahan = :idkelurahan"
            params["idkelurahan"] = idkelurahan

        if rekap:
            query += """
            GROUP BY EXTRACT(YEAR FROM a.masaakhir)::int, COALESCE(jr.keterangan, e.jnskend, '-')
            ORDER BY EXTRACT(YEAR FROM a.masaakhir)::int, COALESCE(jr.keterangan, e.jnskend, '-')
            """
        else:
            query += " ORDER BY EXTRACT(YEAR FROM a.masaakhir)::int, b.objekbadanno"

        if limit:
            query += " LIMIT :limit"
            params["limit"] = limit

        result = db.execute(text(query), params)

        return [dict(row._mapping) for row in result]

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}"
        )
