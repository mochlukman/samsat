import os

import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.infrastructure.repositories.pembayaran_repository_impl import PembayaranRepositoryImpl
from app.schemas.pembayaran_schema import UpdateNoseriRequest


@pytest.mark.parametrize("payload", [
    {}, {"all": True}, {"all": True, "nopol": "DG1", "tglbayar": "2026-12-16", "pg": True},
    {"idkohir": 1, "noseri": "  "},
])
def test_serial_target_validation(payload):
    with pytest.raises(ValidationError):
        UpdateNoseriRequest.model_validate({"noseri": "2600000004", **payload})


@pytest.mark.skipif(not os.getenv("TEST_DATABASE_URL"), reason="PostgreSQL required")
def test_multi_skp_serial_and_rollback():
    engine = create_engine(os.environ["TEST_DATABASE_URL"], execution_options={
        "schema_translate_map": {"public": "pg_temp"},
    })
    with engine.connect() as conn, conn.begin() as tx:
        for table in ("transdatakohir", "transpembayaran", "transstshistory", "vw_penetapanomzet"):
            conn.execute(text(f"CREATE TEMP TABLE {table} AS SELECT * FROM public.{table} LIMIT 0"))
        conn.execute(text("SET LOCAL search_path TO pg_temp, pg_catalog"))
        conn.execute(text("""
            INSERT INTO transdatakohir(idkohir,idwp,ntpd)
                SELECT i, CASE WHEN i=4 THEN 2 ELSE 1 END, CASE WHEN i=3 THEN 'OTHER' ELSE 'N1' END FROM generate_series(1,6) i;
            INSERT INTO vw_penetapanomzet(idkohir,objekbadanno)
                SELECT i, CASE WHEN i=4 THEN 'DG2' ELSE 'DG1' END FROM generate_series(1,6) i;
            INSERT INTO transstshistory(idkohir,nokohir,nourut,tglbayar,keterangan,namapenyetor,sts)
                SELECT i,'K'||i,1,date '2026-12-16' - CASE WHEN i=5 THEN 1 ELSE 0 END,
                    CASE WHEN i=2 THEN 'OLD' WHEN i=6 THEN 'KEEP' ELSE '2600000000' END,'A',33
                FROM generate_series(2,6) i;
            INSERT INTO transstshistory(idkohir,nokohir,nourut,tglbayar,keterangan,namapenyetor)
                VALUES (2,'K2b',1,'2026-12-16','DIFFERENT','A');
            INSERT INTO transpembayaran(idbayar,idkohir,nokohir,nourut,tglbayar,keterangan,namapenyetor,idbend)
                VALUES (10,1,'K1',1,'2026-12-16 11:00','2600000000','A',32),
                       (20,2,'K2',1,'2026-12-16','OLD','A',32);
        """))
        with Session(conn, join_transaction_mode="create_savepoint") as db:
            repo = PembayaranRepositoryImpl(db)
            with pytest.raises(HTTPException) as err:
                repo.update_noseri(UpdateNoseriRequest(idbayar=10, idkohir=2, noseri="2600000005"), "tester")
            assert err.value.status_code == 422
            repo.update_noseri(UpdateNoseriRequest(
                all=True, nopol="DG1", tglbayar="2026-12-16", noseri_lama="OLD",
                pg=True, ntpd="N1", noseri="2600000001", namapenyetor="B",
            ), "tester")
            for table, count in (("transpembayaran", 2), ("transstshistory", 3)):
                assert db.scalar(text(f"""
                    SELECT count(*) FROM {table} WHERE keterangan='2600000001' AND namapenyetor='B'
                      AND updated_by='tester' AND idkohir IN (1,2)
                """)) == count
            assert db.scalar(text("SELECT sts FROM transstshistory WHERE nokohir='K2'")) == 33
            assert db.scalar(text("SELECT count(*) FROM transstshistory WHERE idkohir>2 AND keterangan='2600000001'")) == 0
            repo.update_noseri(UpdateNoseriRequest(
                all=True, nopol="DG1", tglbayar="2026-12-16", noseri="2600000002",
            ), "tester")
            assert db.execute(text("SELECT idkohir FROM transstshistory WHERE keterangan='2600000002'")).all() == [(3,)]

            db.execute(text("ALTER TABLE transstshistory ADD CHECK (updated_by <> 'reject')"))
            db.commit()
            with pytest.raises(IntegrityError):
                repo.update_noseri(UpdateNoseriRequest(idkohir=1, noseri="2600000003"), "reject")
            for table in ("transstshistory", "transpembayaran"):
                assert db.scalar(text(f"SELECT keterangan FROM {table} WHERE idkohir=1")) == "2600000001"
        tx.rollback()
