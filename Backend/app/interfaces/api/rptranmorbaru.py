from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from datetime import date
from app.core.database import SessionLocal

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
    tgldaftar: int | None = Query(None, description="Tanggal Pendaftaran Kendaraan"),
    jnskendid: str | None = Query(None, description="Filter jenis kendaraan"),
    roda: int | None = Query(None, description="Filter jumlah roda (Roda 2 atau Roda 4)"),
    idkabkota: int | None = Query(None, description="Filter wilayah"),
    limit: int | None = Query(None, description="Jumlah data"),
    db: Session = Depends(get_db)
):

    try:

        query = """
        SELECT 
			e.roda,
            a.objekbadanno AS nopolisi,
            a.jnskendid,
            'Kendaraan ' || COALESCE(RTRIM(a.jnskendid)) || ' ' || COALESCE(RTRIM(d.jnskend)) AS groupjeniskend,
	        a.idkabkokta,
            CASE 
                WHEN a.kdplat = 'H' THEN 'Pribadi'
                WHEN a.kdplat = 'M' THEN 'Pemerintah'
                ELSE 'Umum'
            END AS tnk,
            a.namabadan AS namapemilik,
            'Kec ' || RTRIM(b.nmkecamatan) || ', ' || COALESCE(RTRIM(a.alamat),'') AS alamat,
            a.nobpkb,
            c.nmmerk as merk,
			a.tahunbuat as tahun,
            (select namatarif from mastertarif m where a.tipe=m.tipe and a.tahunbuat=m.thnbuat limit 1) as tipe,
            a.norangka,
            a.nomesin,
            a.warna,
            a.sdstnk, 
            a.tglskp,
            a.tgldaftar
        FROM masterwp a
        LEFT JOIN masterkecamatan b 
            ON a.idkecamatan = b.idkecamatan
        LEFT JOIN mastermerk c
			ON a.idmerk=c.idmerk
        LEFT JOIN jnskendaraan d 
			ON a.jnskendid=D.jnskendid
		LEFT JOIN jnsjr e 
			ON d.jnsjrid=e.jnsjrid
        WHERE 1=1
        """

        params = {}

        if tgldaftar:
            query += " AND a.tgldaftar = :tgldaftar"
            params["tgldaftar"] = tgldaftar

        if jnskendid:
            query += " AND a.jnskendid = :jnskendid"
            params["jnskendid"] = jnskendid
            
        if roda is not None:
            query += " AND e.roda = :roda"
            params["roda"] = roda

        if idkabkota:
            query += " AND a.idkabkokta = :idkabkota"
            params["idkabkota"] = idkabkota

        query += " ORDER BY a.akhirskp DESC LIMIT :limit"
        params["limit"] = limit

        result = db.execute(text(query), params)

        return [dict(row._mapping) for row in result]

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}"
        )