from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import Optional
from app.core.database import SessionLocal

router = APIRouter(
    prefix="/api/v1/report/datapemilik",
    tags=["rptdatapemilik"]
)


# Dependency DB
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get("/")
def get_datapemilik_report(
    tahunbuat: int | None = Query(None, description="Filter tahun pembuatan kendaraan"),
    jnskendid: str | None = Query(None, description="Filter jenis kendaraan"),
    roda: int | None = Query(None, description="Filter jumlah roda (Roda 2 atau Roda 4)"),
    idkabkota: int | None = Query(None, description="Filter wilayah"),
    limit: int | None = Query(None, description="Filter Data yang ditampilkan"),
    db: Session = Depends(get_db)
):
    try:
        query = """
        SELECT  
            d.roda,
            a.objekbadanno AS nopolisi, 
            a.namabadan AS namapemilik,  
            a.alamat, 
            a.tahunbuat, 
            (
                SELECT m1.nilaitarif 
                FROM mastertarif m1 
                WHERE m1.idmerk=a.idmerk 
                  AND m1.tipe=a.tipe 
                  AND m1.thnbuat=a.tahunbuat 
                LIMIT 1
            ) AS nilaipajak,
            (
                SELECT m2.nilaijual 
                FROM mastertarif m2 
                WHERE m2.idmerk=a.idmerk 
                  AND m2.tipe=a.tipe 
                  AND m2.thnbuat=a.tahunbuat 
                LIMIT 1
            ) AS nilaijual,
            c.jnskend AS jenis, 
            a.merk, 
            a.tipe,  
            a.cylinder,
            b.namabbm AS bbm
        FROM masterwp a
        LEFT JOIN masterbbm b 
            ON a.kodebbm=b.kodebbm
        LEFT JOIN jnskendaraan c 
            ON a.jnskendid=c.jnskendid
        LEFT JOIN jnsjr d 
            ON c.jnsjrid=d.jnsjrid
        WHERE 1=1
        """

        params = {}

        # Filter dinamis
        if tahunbuat is not None:
            query += " AND a.tahunbuat = :tahunbuat"
            params["tahunbuat"] = tahunbuat

        if jnskendid is not None:
            query += " AND a.jnskendid = :jnskendid"
            params["jnskendid"] = jnskendid
            
        if roda is not None:
            query += " AND d.roda = :roda"
            params["roda"] = roda

        if idkabkota:
            query += " AND a.idkabkokta = :idkabkota"
            params["idkabkota"] = idkabkota

        query += " ORDER BY a.tahunbuat DESC LIMIT :limit"
        params["limit"] = limit

        result = db.execute(text(query), params)

        return {
            "status": "success",
            "count": result.rowcount if result.rowcount != -1 else len(result.fetchall()),
            "data": [dict(row._mapping) for row in result]
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error: {str(e)}"
        )