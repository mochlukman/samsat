"""Database integration regression test; fixtures and functions are rolled back.

Set TEST_DATABASE_URL to a PostgreSQL test database containing the app schema.
"""
import os
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text


@pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="TEST_DATABASE_URL is required")
def test_piutang_ageing_settlement_and_summary():
    engine = create_engine(os.environ["TEST_DATABASE_URL"])
    cutoff = date(2026, 9, 16)
    ddl = (Path(__file__).resolve().parents[1] / "db/functions/sp_piutang.sql").read_text(encoding="utf-8")
    with engine.connect() as conn:
        transaction = conn.begin()
        try:
            for table in ['transpenagihan', 'masterwp', 'masterkecamatan', 'masterkabkota', 'jnskendaraan']:
                conn.execute(text(f'CREATE TEMP TABLE {table} AS SELECT * FROM public.{table} LIMIT 0'))
            conn.execute(text(ddl.replace('public.', 'pg_temp.')))
            conn.execute(text("INSERT INTO pg_temp.masterkabkota(idkabkota,nmkabkota) VALUES(1,'Wilayah Uji'),(2,'Wilayah Lain')"))
            conn.execute(text("INSERT INTO pg_temp.masterkecamatan(idkecamatan,idkabkota) VALUES(1,1)"))
            conn.execute(text("INSERT INTO pg_temp.jnskendaraan(jnskendid,jnskend,katid) VALUES('D01','Motor Uji','D'),('A01','Mobil Uji','A')"))
            conn.execute(text("INSERT INTO pg_temp.masterwp(idwp,objekbadanno,jnskendid,idkecamatan,idkabkokta) VALUES(1,'UJI 001','D01',1,2)"))
            days = [0, 346, 347, 365, 730, 731, 749, 1825, 1843, 1844]
            for i, day in enumerate(days, 1):
                conn.execute(text("INSERT INTO pg_temp.transpenagihan(idpenagihan,idwp,masaakhir,pokokpkb,tglpaid) VALUES(:id,1,CAST(:start AS date)+INTERVAL '1 year',100,:reward)"), {'id': i, 'start': cutoff - timedelta(days=day), 'reward': cutoff - timedelta(days=1)})
            special = [
                (20, '06', cutoff, 100, cutoff),  # settled at cutoff: excluded
                (21, '06', cutoff + timedelta(days=1), 100, cutoff),  # settled later: included
                (22, '06', None, 100, cutoff),  # missing settlement date: excluded
                (23, None, None, 0, cutoff),
                (24, None, None, -100, cutoff),
                (25, None, None, 100, cutoff + timedelta(days=1)),  # not yet accrued
            ]
            for ident, status, settled, amount, start in special:
                conn.execute(text("INSERT INTO pg_temp.transpenagihan(idpenagihan,idwp,masaakhir,pokokpkb,status,tglstatus) VALUES(:id,1,CAST(:start AS date)+INTERVAL '1 year',:amount,:status,:settled)"), {'id': ident, 'start': start, 'amount': amount, 'status': status, 'settled': settled})
            result = conn.execute(text('SELECT * FROM pg_temp.sp_piutang_rincian(:d)'), {'d': cutoff}).mappings().all()
            assert {r['PiutangID'] for r in result} == set(range(1, 11)) | {21}
            for row in result:
                day = days[row['PiutangID'] - 1] if row['PiutangID'] <= 10 else 0
                age = (Decimal(day) / 365).quantize(Decimal('0.1'), rounding=ROUND_HALF_UP)
                assert row['Umur'] == age
                bucket = 'Th1' if age < 1 else 'Th2' if age <= 2 else 'Th5' if age <= 5 else 'Th6'
                assert row[bucket] == 100 and sum(row[k] for k in ['Th1', 'Th2', 'Th5', 'Th6']) == 100
            assert len(conn.execute(text("SELECT * FROM pg_temp.sp_piutang_rincian(:d,1,'D')"), {'d': cutoff}).all()) == 11
            assert conn.execute(text("SELECT * FROM pg_temp.sp_piutang_rincian(:d,2,'D')"), {'d': cutoff}).all() == []
            assert conn.execute(text("SELECT * FROM pg_temp.sp_piutang_rincian(:d,1,'A')"), {'d': cutoff}).all() == []
            totals = conn.execute(text('SELECT * FROM pg_temp.sp_piutang_rekapitulasi(:d)'), {'d': cutoff}).mappings().one()
            assert totals['Pokok'] == 1100
            for key in ['Th1', 'Th2', 'Th5', 'Th6']:
                assert totals[key] == sum(r[key] for r in result)
        finally:
            transaction.rollback()
    engine.dispose()
