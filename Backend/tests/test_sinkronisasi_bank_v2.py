"""Run with TEST_DATABASE_URL pointing at PostgreSQL with the application schema."""
import os
from decimal import Decimal
from types import SimpleNamespace
from unittest import TestCase, skipUnless

from fastapi import FastAPI, HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.domain.entities.transpembayaran import TransPembayaran
from app.infrastructure.repositories.transpembayaran_repository_impl import TransPembayaranRepositoryImpl
from app.infrastructure.repositories.pembayaran_repository_impl import PembayaranRepositoryImpl
from app.infrastructure.repositories.setoran_pajak_repository_impl import SetoranPajakRepositoryImpl
from app.interfaces.api.pembayaran import router, sinkronisasi_bank_v2
from app.schemas.pembayaran_schema import SynchronizePembayaranV2Request, UpdateNoseriRequest
from app.schemas.setoran_pajak_schema import SaveDetailRequest
from app.usecases.pembayaran_usecase import PembayaranUsecase

CODE = "2082010001231430"


class BankV2Test(TestCase):
    def test_contract(self):
        app = FastAPI()
        app.include_router(router)
        paths = app.openapi()["paths"]
        for route in ("sinkronisasi-bank", "sinkronisasi-bank-v2"):
            self.assertIn("post", paths["/api/v1/pembayaran/" + route])
        for code in ("123", "A" * 16, CODE + "0"):
            with self.assertRaises(ValidationError):
                SynchronizePembayaranV2Request(kodebayar=code, jmlbayar=120, terminal_id="ESPAY")

    @skipUnless(os.getenv("TEST_DATABASE_URL"), "TEST_DATABASE_URL required")
    def test_confirmation_and_setoran(self):
        engine = create_engine(os.environ["TEST_DATABASE_URL"], execution_options={
            "schema_translate_map": {"public": "pg_temp"},
        })
        with engine.connect() as conn, conn.begin() as tx:
            for table in ("transactioncontrol", "transdatakohir", "transstshistory", "transsts",
                          "transstsdet", "transpembayaran", "masterhistory", "masterjnspendapatan",
                          "vw_penetapanomzet"):
                conn.execute(text(f"CREATE TEMP TABLE {table} AS SELECT * FROM public.{table} LIMIT 0"))
            conn.execute(text("SET LOCAL search_path TO pg_temp, pg_catalog"))
            conn.execute(text("""
                CREATE TEMP TABLE vw_bend(idbend bigint, idupt bigint, uptidkoord bigint);
                INSERT INTO vw_bend VALUES (1,5,NULL);
                INSERT INTO transsts(idsts,idupt,tglsts,statbayar) VALUES (23,5,current_date,'3');
                INSERT INTO masterjnspendapatan(idjnsd,rekeningdenda) VALUES (10,'11'),(11,NULL);
                INSERT INTO transactioncontrol(jenispendapatanid,lastnum) VALUES ('NTPD',41);
                INSERT INTO transdatakohir(idkohir,kohirinfo) VALUES (1,:code),(2,:code);
                INSERT INTO transstshistory(nokohir,idkohir,nourut,tglbayar,jmlbayar,jmlbayardenda,
                    transaksi,keterangan,bendaharaid) VALUES
                    ('K1',1,1,current_date,100,20,'T','S123',1),
                    ('K2',2,1,current_date,500,0,'T','S456',1);
                INSERT INTO vw_penetapanomzet(nokohir,idkohir,koderek,idjnsd,vwopsprov,vwopskota,
                    vwdendaopsprov,vwdendaopskota) VALUES
                    ('K1',1,'4.1.1.01',10,0,0,0,0),('K2',2,'4.9.9.01',10,0,0,0,0)
            """), {"code": CODE})
            with Session(conn, join_transaction_mode="create_savepoint") as db:
                usecase = PembayaranUsecase(PembayaranRepositoryImpl(db))
                sts = SetoranPajakRepositoryImpl(db)

                def confirm(code=CODE, amount=120):
                    payload = SynchronizePembayaranV2Request(
                        kdBayar=code, amount=amount, terminalId="ESPAY",
                    )
                    return sinkronisasi_bank_v2(payload, SimpleNamespace(userid="tester"), usecase)

                self.assertEqual(sts.get_available_payments(23), [])
                for code, amount, error in [("0"*16, 120, "21"), (CODE, 620, "24")]:
                    with self.assertRaises(HTTPException) as exc:
                        confirm(code, amount)
                    self.assertTrue(exc.exception.detail.startswith(error))
                db.execute(text("UPDATE transstshistory SET tglbayar=current_date-1"))
                with self.assertRaises(HTTPException) as exc:
                    confirm()
                self.assertTrue(exc.exception.detail.startswith("22"))
                result = confirm("0"*10 + CODE)
                self.assertEqual(result.ntpd, result.tglntpd.strftime("%y") + "00000165")
                self.assertEqual(db.execute(text(
                    "SELECT ntpd,idbank,updated_by FROM transdatakohir"
                )).all(), [(result.ntpd, "359", "tester")]*2)
                with self.assertRaises(HTTPException) as exc:
                    confirm()
                self.assertTrue(exc.exception.detail.startswith("23"))
                self.assertEqual(db.scalar(text("SELECT lastnum FROM transactioncontrol")), 42)
                rows = sts.get_available_payments(23)
                self.assertEqual({r.jenis_tarif for r in rows}, {"pokok", "denda"})
                saved = sts.save_details(23, SaveDetailRequest(items=[
                    dict(nokohir=r.nokohir, tipe=r.jenis_tarif, idjnsd=r.idjnsd, nilaists=r.jumlah)
                    for r in rows
                ]), "tester")
                self.assertEqual(saved.inserted_count, 2)
                self.assertEqual(sts.get_available_payments(23), [])

                # Older payments may have a journal but no STS history yet.
                code = "2082030454040942"
                db.execute(text("""
                    INSERT INTO transdatakohir(idkohir,kohirinfo) VALUES (3,:code);
                    INSERT INTO transpembayaran(idbayar,idkohir,nokohir,nourut,tglbayar,
                        jmlbayar,jmlbayardenda) VALUES
                        (3,3,'K3',1,current_date + time '09:42',1671800,98);
                    INSERT INTO vw_penetapanomzet(idkohir,nokohir,koderek)
                        VALUES (3,'K3','4.1.1.01'),(3,'K3','4.1.1.01')
                """), {"code": code})
                db.commit()  # Keep the fixture across the expected amount-mismatch rollback.
                with self.assertRaises(HTTPException) as exc:
                    confirm(code, 1671800)
                self.assertTrue(exc.exception.detail.startswith("24"))
                result = sinkronisasi_bank_v2(SynchronizePembayaranV2Request(
                    kodebayar=code, jmlbayar=1671898, terminal_id="1234567890",
                ), SimpleNamespace(userid="tester"), usecase)
                self.assertEqual((result.statuscode, result.idbank), ("00", "131"))

                # History overlaps one journal component and omits another.
                db.execute(text("""
                    INSERT INTO transdatakohir(idkohir,kohirinfo) VALUES (4,'2082030454050942');
                    INSERT INTO transpembayaran(idbayar,idkohir,nokohir,nourut,tglbayar,
                        jmlbayar,jmlbayardenda) VALUES
                        (4,4,'K4',1,current_date,100,0),(5,4,'K5',1,current_date,20,0);
                    INSERT INTO transstshistory(idkohir,nokohir,nourut,tglbayar,jmlbayar)
                        VALUES (4,'K4',1,current_date,100);
                    INSERT INTO vw_penetapanomzet(idkohir,nokohir,koderek)
                        VALUES (4,'K4','4.1.1.01'),(4,'K5','4.1.1.01')
                """))
                self.assertEqual(confirm("2082030454050942").statuscode, "00")

                # A new journal is mirrored, counted once and eligible after serial validation.
                new_code = "2082030454060942"
                db.execute(text("""
                    INSERT INTO transdatakohir(idkohir,idwp,kohirinfo) VALUES (6,7,:code);
                    INSERT INTO vw_penetapanomzet(idkohir,nokohir,koderek,idjnsd,vwopsprov,
                        vwopskota,vwdendaopsprov,vwdendaopskota)
                    VALUES (6,'K6','4.1.1.01',10,0,0,0,0)
                """), {"code": new_code})
                journal = TransPembayaranRepositoryImpl(db)
                entry = TransPembayaran(
                    idbayar=6, idkohir=6, nokohir="K6", nourut=1,
                    tglbayar=db.scalar(text("SELECT localtimestamp")),
                    jmlbayar=Decimal("100"), jmlbayardenda=Decimal("20"), transaksi="T",
                    nosspd="T6", namapenyetor="Tester", keterangan="2600000000", idbend=1,
                )
                journal.create(entry)
                entry.jmlbayar = Decimal("105")
                journal.update(6, entry)
                self.assertEqual(confirm(new_code, 125).statuscode, "00")
                self.assertFalse(any(r.nokohir == "K6" for r in sts.get_available_payments(23)))
                usecase.update_noseri(UpdateNoseriRequest(idbayar=6, noseri=f"{entry.tglbayar:%y}12345678"), "tester")
                available = [r for r in sts.get_available_payments(23) if r.nokohir == "K6"]
                self.assertEqual({(r.jenis_tarif, r.jumlah) for r in available},
                                 {("pokok", 105), ("denda", 20)})
                sts.save_details(23, SaveDetailRequest(items=[
                    dict(nokohir=r.nokohir, tipe=r.jenis_tarif, idjnsd=r.idjnsd, nilaists=r.jumlah)
                    for r in available
                ]), "tester")
                self.assertEqual(db.execute(text("""
                    SELECT p.sts,p.stsdenda,h.sts,h.stsdenda FROM transpembayaran p
                    JOIN transstshistory h USING (idkohir,nokohir,nourut) WHERE p.idbayar=6
                """)).one(), ("23", "23", 23, 23))
                with self.assertRaises(HTTPException):
                    journal.delete(6)
            tx.rollback()
