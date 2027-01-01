from sqlalchemy.orm import Session

from app.domain.repositories.report_repository import ReportRepository
from app.infrastructure.orm.models import MasterMerk, MasterWp
from sqlalchemy import text


class ReportRepositoryImpl(ReportRepository):
    def __init__(self, db: Session):
        self.db = db

    def get_sample_report(self) -> list[dict]:
        # rows = (
        #     self.db.query(
        #         MasterMerk.kdmerk.label("kdmerk"),
        #         MasterMerk.nmmerk.label("nmmerk"),
        #         MasterWp.merk.label("merk_wp"),
        #         MasterWp.tipe.label("tipe"),
        #         MasterWp.namapemilik.label("namapemilik"),
        #         MasterWp.kodepolisi.label("kodepolisi"),
        #     )
        #     .join(MasterMerk, MasterWp.idmerk == MasterMerk.idmerk)
        #     .order_by(MasterWp.created_at.desc())
        #     .limit(5)
        #     .all()
        # )

        query = text("""
            SELECT 
                m.kdmerk, 
                m.nmmerk, 
                w.merk AS merk_wp,
                w.tipe,
                w.namapemilik,
                w.kodepolisi
            FROM masterwp w
            INNER JOIN mastermerk m ON w.idmerk = m.idmerk
            ORDER BY w.created_at DESC
            LIMIT 5
        """)
        
        rows = self.db.execute(query)
        return [row._asdict() for row in rows]

    def get_sample_report_masterwp(self, idkabkota: int | None = None) -> list[dict]:
        query = text("""
            SELECT
                w.idwp,
                w.kodepolisi,
                w.merk,
                w.tipe,
                w.namapemilik,
                w.alamat,
                w.created_at
            FROM masterwp w
            WHERE (:idkabkota IS NULL OR w.idkabkokta = :idkabkota)
            ORDER BY w.created_at DESC
            LIMIT 5
        """)

        rows = self.db.execute(query, {"idkabkota": idkabkota})
        return [row._asdict() for row in rows]

    def get_report_by_idwp(self, idwp: int) -> dict | None:
        row = (
            self.db.query(
                MasterWp.idwp.label("idwp"),
                MasterWp.kodepolisi.label("kodepolisi"),
                MasterWp.merk.label("merk"),
                MasterWp.tipe.label("tipe"),
                MasterWp.namapemilik.label("namapemilik"),
                MasterWp.alamat.label("alamat"),
                MasterWp.created_at.label("created_at"),
            )
            .filter(MasterWp.idwp == idwp)
            .first()
        )
        if not row:
            return None
        return row._asdict()
