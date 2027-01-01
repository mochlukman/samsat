"""Run with TEST_DATABASE_URL pointing to a PostgreSQL database with the app schema."""
import os
from datetime import date
from pathlib import Path
from unittest import TestCase, skipUnless

from fastapi import HTTPException
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.infrastructure.repositories.setoran_pajak_repository_impl import SetoranPajakRepositoryImpl
from app.schemas.setoran_pajak_schema import SaveDetailRequest


@skipUnless(os.getenv("TEST_DATABASE_URL"), "TEST_DATABASE_URL is required")
def test_available_payments_and_independent_assignment():
    engine = create_engine(os.environ["TEST_DATABASE_URL"])
    with engine.connect() as conn, conn.begin() as tx:
        # Only temporary tables are visible to the repository during this test.
        for table in ("transsts", "transstsdet", "transstshistory", "transdatakohir",
                      "masterhistory", "masterjnspendapatan", "transpembayaran",
                      "masterbendahara", "masterpegawai", "vw_penetapanomzet"):
            conn.execute(text(f"CREATE TEMP TABLE {table} AS SELECT * FROM public.{table} LIMIT 0"))
        conn.execute(text("SET LOCAL search_path TO pg_temp, pg_catalog"))
        view = (Path(__file__).resolve().parents[1] / "db/views/vw_bend.sql").read_text()
        conn.execute(text(view.replace("public.", "pg_temp.")))
        conn.execute(text("""
            INSERT INTO transsts(idsts,idupt,statbayar,tglsts) VALUES (23,5,'3','2025-01-06');
            INSERT INTO masterpegawai(idpegawai,idupt) VALUES (1,5),(2,7);
            INSERT INTO masterbendahara(idbend,idpegawai,koordinator)
                VALUES (1,1,NULL),(2,2,1),(3,2,NULL);
            INSERT INTO masterjnspendapatan(idjnsd,rekeningdenda) VALUES (10,'11'),(11,NULL);
            INSERT INTO masterhistory(idhistory,idwp,objekbadanno,dateupdhist)
                VALUES (1,7,'OLD','2020-01-01'),(2,7,'LATEST','2024-01-01');
            INSERT INTO transdatakohir(idkohir,idupt,ntpd)
                SELECT i,7,CASE WHEN i <> 4 THEN 'NTPD' END FROM generate_series(1,10) i;
            INSERT INTO transstshistory(nokohir,nourut,idkohir,tglbayar,bendaharaid,
                transaksi,keterangan,jmlbayar,jmlbayardenda,sts,stsdenda)
                SELECT 'K'||i,1,i,'2025-01-06',CASE WHEN i=1 THEN 2 WHEN i=3 THEN 3 ELSE 1 END,
                    CASE WHEN i=5 THEN 'X' ELSE 'T' END,
                    CASE WHEN i=6 THEN 'S00000000' WHEN i=2 THEN 'A' ELSE 'B' END,
                    CASE WHEN i IN (2,8) THEN 0 ELSE 100 END,
                    CASE WHEN i=8 THEN 0 ELSE 20 END,
                    CASE WHEN i=9 THEN 42 END, CASE WHEN i IN (2,10) THEN 43 END
                FROM generate_series(1,10) i;
            INSERT INTO vw_penetapanomzet(nokohir,idkohir,koderek,wpid,obn,jenis,namabadan,
                masaawal,idjnsd,vwopsprov,vwopskota,vwdendaopsprov,vwdendaopskota)
                SELECT 'K'||i,i,CASE WHEN i=7 THEN '4.9.9' WHEN i=8 THEN '4.1.1.02' ELSE '4.1.1.01' END,
                    7,'7','PKB','Owner','2024-12-01',10,
                    CASE WHEN i=10 THEN 60 ELSE 0 END,0,CASE WHEN i=1 THEN 12 ELSE 0 END,0
                FROM generate_series(1,10) i;
            INSERT INTO transpembayaran(idbayar,nokohir,idkohir,nourut) VALUES (55,'K1',1,1);
        """))
        with Session(conn, join_transaction_mode="create_savepoint") as db:
            repo = SetoranPajakRepositoryImpl(db)
            rows = repo.get_available_payments(23)
            assert [(r.payment_key, r.jumlah) for r in rows] == [
                ("K2p1", 0), ("K1p1", 100), ("K1d1", 12), ("K9d1", 20), ("K10p1", 60),
            ]
            assert repo.get_available_payments(23, "2025-01-05") == []
            assert repo.get_available_payments(23, "2025-01-06") == rows
            with TestCase().assertRaises(HTTPException) as invalid_date:
                repo.get_available_payments(23, "2025-01-07")
            assert invalid_date.exception.status_code == 422
            assert invalid_date.exception.detail == "Cek data Tanggal STS dan Tanggal Bayar"
            pokok, denda = rows[1:3]
            assert (pokok.nokohir, pokok.idbayar, pokok.idjnsd, denda.idjnsd) == ("K1", 55, 10, 11)
            assert pokok.nopol == "LATEST<br />nopol lama"
            assert pokok.masa_stnk == date(2024, 12, 1).isoformat()
            assert pokok.kdrek == denda.kdrek == "4.1.1.01"

            # Another assessment can qualify K10, but must not supply its amount or code.
            with db.begin_nested() as sibling:
                db.execute(text("""
                    UPDATE vw_penetapanomzet SET koderek='4.9.9' WHERE idkohir=10;
                    INSERT INTO vw_penetapanomzet(nokohir,idkohir,koderek,vwopsprov)
                        VALUES ('K10',11,'4.1.1.01',999);
                """))
                matches = [r for r in repo.get_available_payments(23) if r.nokohir == "K10"]
                assert [(r.payment_key, r.kdrek, r.jumlah) for r in matches] == [("K10p1", "4.9.9", 60)]
                sibling.rollback()

            def save(*components):
                request = SaveDetailRequest(items=[dict(
                    idbayar=row.idbayar, nokohir=row.nokohir, tipe=row.jenis_tarif,
                    idjnsd=row.idjnsd, nilaists=row.jumlah,
                ) for row in components])
                repo.save_details(23, request, "test")

            for changes in ({"jumlah": 99}, {"idjnsd": 11}, {"nokohir": "K3", "idbayar": None}):
                with TestCase().assertRaises(HTTPException) as invalid:
                    save(denda, pokok.model_copy(update=changes))
                assert invalid.exception.status_code in (409, 422)
                assert db.scalar(text("SELECT count(*) FROM transstsdet")) == 0
            with db.begin_nested() as future:
                db.execute(text("UPDATE transstshistory SET tglbayar='2025-01-07' WHERE nokohir='K1'"))
                with TestCase().assertRaises(HTTPException) as invalid:
                    save(pokok)
                assert invalid.exception.status_code == 409
                future.rollback()
            save(pokok)
            assert [r.payment_key for r in repo.get_available_payments(23) if r.nokohir == "K1"] == ["K1d1"]
            with TestCase().assertRaises(HTTPException) as conflict:
                save(pokok)
            assert conflict.exception.status_code == 409
            save(denda)
            save(rows[3])
            assert db.execute(text("SELECT sts,stsdenda FROM transstshistory WHERE nokohir='K9'")).one() == (42, 23)
            assert [r.payment_key for r in repo.get_available_payments(23)] == ["K2p1", "K10p1"]
            db.execute(text("INSERT INTO transsts(idsts,idupt,tglsts) VALUES (24,5,'2025-01-06')"))
            repo.delete_sts(23, current_user="test")
            assert repo.get_available_payments(24) == rows
            # A zero PKB component is eligible even without a payment row.
            db.execute(text("UPDATE transsts SET statbayar='3' WHERE idsts=24"))
            request = SaveDetailRequest(items=[dict(
                nokohir="K2", tipe="pokok", idjnsd=10, nilaists=0,
            )])
            assert repo.save_details(24, request, "test").inserted_count == 1
        tx.rollback()
