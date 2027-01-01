"""Exercise the delete route against temporary PostgreSQL tables only."""
import os
from datetime import timedelta
from unittest import TestCase, skipUnless

from fastapi import HTTPException, Request
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.core.session_store import APPUSER_SESSIONS
from app.interfaces.api.setoran_pajak import delete_setoran_pajak, get_usecase


@skipUnless(os.getenv("TEST_DATABASE_URL"), "TEST_DATABASE_URL is required")
def test_delete_sts_releases_only_its_assignments():
    engine = create_engine(os.environ["TEST_DATABASE_URL"])
    with engine.connect() as conn, conn.begin() as tx:
        for table in ("transsts", "transstsdet", "transstshistory", "transpembayaran"):
            conn.execute(text(f"CREATE TEMP TABLE {table} AS SELECT * FROM public.{table} LIMIT 0"))
        conn.execute(text("SET LOCAL search_path TO pg_temp, pg_catalog"))
        conn.execute(text("""
            ALTER TABLE transsts ADD PRIMARY KEY (idsts);
            ALTER TABLE transstsdet ADD FOREIGN KEY (idsts) REFERENCES transsts;
            INSERT INTO transsts(idsts, nosts, statbayar, ntpd) VALUES
                (23,'20261215/HALUT','3',NULL), (42,'OTHER','3','issued');
            INSERT INTO transstsdet(idstsdet,idsts) VALUES (1,23),(2,23),(3,42);
            INSERT INTO transstshistory(nokohir,sts,stsdenda) VALUES
                ('A',23,42),('B',42,23),('C',23,23),('D',42,42);
            INSERT INTO transpembayaran(idbayar,nokohir,sts,stsdenda)
                SELECT row_number() OVER (),nokohir,sts::text,stsdenda::text FROM transstshistory;
            CREATE TEMP TABLE blocker (idsts bigint REFERENCES transsts);
            INSERT INTO blocker VALUES (23);
        """))
        token = APPUSER_SESSIONS.create("aris.halut", timedelta(minutes=1))
        try:
            request = Request({"type": "http", "headers": [
                (b"authorization", f"Bearer {token}".encode()),
            ]})
            # Direct calls skip the router dependency which normally sets the authenticated actor.
            request.state.userid = APPUSER_SESSIONS.require_userid(token)
            with Session(conn, join_transaction_mode="create_savepoint") as db:
                def delete(header):
                    return delete_setoran_pajak(header, request, get_usecase(db))

                # A failure at the final DELETE must roll back the earlier writes.
                for header, code in [(99, 404), (42, 409), (23, 500)]:
                    with TestCase().assertRaises(HTTPException) as error:
                        delete(header)
                    assert error.exception.status_code == code
                assert db.scalar(text("SELECT count(*) FROM transstsdet")) == 3
                for table in ("transstshistory", "transpembayaran"):
                    assert db.scalar(text(f"SELECT count(*) FROM {table} WHERE sts IS NOT NULL "
                                          "AND stsdenda IS NOT NULL AND updated_by IS NULL")) == 4
                db.execute(text("DELETE FROM blocker"))
                assert delete(23) == {"status": "success", "message": "Data STS berhasil dihapus."}
                assert db.execute(text("SELECT idsts FROM transsts")).scalars().all() == [42]
                assert db.execute(text("SELECT idsts FROM transstsdet")).scalars().all() == [42]
                for table in ("transstshistory", "transpembayaran"):
                    rows = db.execute(text(f"""
                        SELECT sts::text,stsdenda::text,updated_by,updated_at IS NOT NULL
                        FROM {table} ORDER BY nokohir
                    """)).all()
                    assert rows == [
                        (None, "42", "aris.halut", True), ("42", None, "aris.halut", True),
                        (None, None, "aris.halut", True), ("42", "42", None, False),
                    ]
                assert db.scalar(text("""
                    SELECT count(*) FROM transstshistory
                    WHERE userupd='aris.halut' AND dateupd=CURRENT_DATE
                """)) == 3
        finally:
            APPUSER_SESSIONS.revoke(token)
        tx.rollback()
