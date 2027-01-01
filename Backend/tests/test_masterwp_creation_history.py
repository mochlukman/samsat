"""Exercise registration against temporary tables in a PostgreSQL app database."""
import os
from types import SimpleNamespace
from unittest import TestCase, skipUnless
from unittest.mock import patch

from sqlalchemy import create_engine, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.domain.entities.masterwp import MasterWp as VehicleEdit
from app.infrastructure.orm.models import MasterHistory, MasterWp
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.interfaces.api.masterwp import create_masterwp
from app.schemas.masterwp_schema import MasterWpCreate
from app.usecases.masterwp_usecase import MasterWpUseCase


@skipUnless(os.getenv("TEST_DATABASE_URL"), "TEST_DATABASE_URL required")
class MasterWpCreationTest(TestCase):
    def test_snapshot_and_rollback(self):
        engine = create_engine(os.environ["TEST_DATABASE_URL"])
        with engine.connect() as conn, conn.begin() as tx:
            for table in ("masterwp", "masterwpdata", "masterhistory"):
                conn.execute(text(f"CREATE TEMP TABLE {table} (LIKE public.{table} INCLUDING IDENTITY)"))
                for field in ("created_at", "updated_at"):
                    conn.execute(text(f"ALTER TABLE {table} ALTER COLUMN {field} SET DEFAULT now()"))
            conn.execute(text("SET LOCAL search_path TO pg_temp, pg_catalog"))
            with Session(conn, join_transaction_mode="create_savepoint") as db:
                repo = MasterWpRepositoryImpl(db)
                uc = MasterWpUseCase(repo)
                payload = MasterWpCreate(
                    objekbadanno="DG 1234 AB", namabadan="Test", insidentil="0",
                    kdplat="01", norangka="FRAME", nomesin="ENGINE", warna="Biru",
                    created_by="creator", idjnsd=1, kendke=1,
                    idkabkokta=3, nobpkb="BPKB", nostnkb="STNK",
                    nikpemilik="1234567890123456", alamat="Test", idkecamatan=1, idkelurahan=1,
                    jnskendid="D01", idmerk=1, tahunbuat=2020, tglstnk="2025-01-01", sdstnk="2030-01-01",
                )
                with patch.object(repo, "_get_wpdata_revenue_ids", return_value=[1, 2, 3, 4]), \
                     patch.object(repo, "get_by_objekbadanno", return_value=None), patch.object(repo, "local_mutasi_code", return_value="03"):
                    wp = create_masterwp(payload, SimpleNamespace(userid="operator", kdgroup="administrator"), uc)
                    history = db.scalars(select(MasterHistory)).one()
                    self.assertEqual(history.kdhist, "new")
                    self.assertEqual(history.nopollama, "")
                    self.assertEqual(history.userupdhist, "operator")
                    self.assertIsNotNone(history.dateupdhist)
                    self.assertEqual(history.objekbadanno, "DG1234AB")
                    for field in set(MasterWp.__table__.columns.keys()) & set(MasterHistory.__table__.columns.keys()):
                        self.assertEqual(getattr(history, field), getattr(wp, field), field)

                    uc.create("DG5678CD", "Transfer", "0", "DG1111AA", "01",
                              userupdhist="police", kdhist="ms1", kendke=1)
                    self.assertEqual(db.scalars(select(MasterHistory.kdhist).order_by(
                        MasterHistory.idhistory
                    )).all(), ["new", "ms1"])

                    db.execute(text("ALTER TABLE masterhistory ADD CHECK (objekbadanno <> 'REJECT')"))
                    db.commit()
                    with self.assertRaises(IntegrityError):
                        uc.create("REJECT", "Test", "0", None, "01", userupdhist="operator", kendke=1)
                    self.assertEqual(db.scalar(text("SELECT count(*) FROM masterwp")), 2)
                    self.assertEqual(db.scalar(text("SELECT count(*) FROM masterwpdata")), 8)
                    self.assertEqual(db.scalar(text("SELECT count(*) FROM masterhistory")), 2)
                    edit = VehicleEdit(idwp=wp.idwp, insidentil="0", alamat="Baru", updated_by="operator")
                    repo.update(wp.idwp, edit, fields_set={"alamat"}, change_prefix="jb")
                    pair = db.scalars(select(MasterHistory).where(MasterHistory.kdhist.in_(["jb1", "jb2"]))
                                      .order_by(MasterHistory.idhistory)).all()
                    self.assertEqual([(row.kdhist, row.alamat) for row in pair], [("jb1", "Test"), ("jb2", "Baru")])
                    db.execute(text("ALTER TABLE masterhistory ADD CHECK (kdhist <> 'hw2')"))
                    db.commit()
                    edit.alamat = "Rejected"
                    with self.assertRaises(IntegrityError):
                        repo.update(wp.idwp, edit, fields_set={"alamat"}, change_prefix="hw")
                    self.assertEqual(db.get(MasterWp, wp.idwp).alamat, "Baru")
                    self.assertEqual(db.scalar(text("SELECT count(*) FROM masterhistory")), 4)
            tx.rollback()
