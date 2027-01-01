from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.core.database import SessionLocal
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.regional_access import report_area

router = APIRouter(
    prefix="/api/v1/report/suratteguran",
    tags=["rptsuratteguran"]
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_suratteguran_report(
    periode: int | None = Query(None, description="Filter tahun pembuatan kendaraan"),
    jnskendid: str | None = Query(None, description="Filter jenis kendaraan"),
    roda: int | None = Query(None, description="Filter jumlah roda (Roda 2 atau Roda 4)"),
    idkabkota: int | None = Query(None, description="Filter wilayah"),
    limit: int | None = Query(None, description="Filter Data yang ditampilkan"),
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db)
):
    idkabkota = report_area(user, idkabkota, induk=True)
    try:
        query = """
        SELECT
		    g.roda,
            b.objekbadanno AS nopolisi,
            b.jnskendid,
            'Kendaraan ' || COALESCE(RTRIM(b.jnskendid)) || ' ' || COALESCE(RTRIM(e.jnskend)) AS groupjeniskend,
	        b.idkabkokta,
            CASE 
                WHEN b.kdplat = 'H' THEN 'Pribadi'
                WHEN b.kdplat = 'M' THEN 'Pemerintah'
                ELSE 'Umum'
            END AS tnk,
            b.namabadan AS namapemilik,
            'Kec ' || RTRIM(c.nmkecamatan) || ', ' || COALESCE(RTRIM(b.alamat),'') AS alamat,
            b.nobpkb,
			d.nmmerk as merk,
			(select namatarif from mastertarif m where b.tipe=m.tipe and b.tahunbuat=m.thnbuat limit 1) as tipe,
			b.tahunbuat as tahun,
			f.nama as petugaspenagih,
			a.pokokpkb as pokokpkb,
			a.dendapkb as dendapkb,
			a.pokokswd as swdkljj,
			a.masaakhir as tagihansd,
			a.tglteguran as tanggalsurat 
        FROM transpenagihan a
		LEFT JOIN masterwp b
			ON a.idwp=b.idwp
        LEFT JOIN masterkecamatan c 
            ON b.idkecamatan = c.idkecamatan
		LEFT JOIN mastermerk d
			ON b.idmerk=d.idmerk
        LEFT JOIN jnskendaraan e 
			ON b.jnskendid=e.jnskendid
		 LEFT JOIN masterpegawai f 
			ON a.petugas=f.idpegawai
		LEFT JOIN jnsjr g 
			ON e.jnsjrid=g.jnsjrid
        WHERE 1=1 
        """

        params = {}

        if periode:
            query += " AND EXTRACT(YEAR FROM a.tglteguran) = :periode"
            params["periode"] = periode

        if jnskendid:
            query += " AND b.jnskendid = :jnskendid"
            params["jnskendid"] = jnskendid
            
        if roda is not None:
            query += " AND g.roda = :roda"
            params["roda"] = roda

        if idkabkota:
            query += " AND b.idkabkokta = :idkabkota"
            params["idkabkota"] = idkabkota

        query += " ORDER BY a.tglteguran DESC LIMIT :limit"
        params["limit"] = limit

        result = db.execute(text(query), params)

        return [dict(row._mapping) for row in result]

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}"
        )