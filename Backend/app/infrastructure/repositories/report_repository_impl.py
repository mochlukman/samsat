from sqlalchemy.orm import Session

from app.domain.repositories.report_repository import ReportRepository
from app.infrastructure.orm.models import MasterMerk, MasterWp
from sqlalchemy import text


class ReportRepositoryImpl(ReportRepository):
    def __init__(self, db: Session):
        self.db = db

    def get_upt_summary(self) -> list[dict]:
        # Aggregate before joining. A vehicle can have multiple tax components
        # and a deposit can have multiple STS details.
        query = text("""
            WITH units AS (
                SELECT idupt, nmupt, akroupt, idkabkota,
                       count(*) OVER (PARTITION BY idkabkota) AS owners
                FROM masterupt WHERE idparent = 2
            ), candidates AS (
                SELECT u.idupt, CASE
                    WHEN u.idkabkota IS NOT NULL AND u.owners = 1 THEN u.idkabkota
                    ELSE (
                        SELECT CASE WHEN count(*) = 1 THEN min(k.idkabkota) END
                        FROM masterkabkota k
                        WHERE lower(trim(u.nmupt)) LIKE '% ' ||
                              regexp_replace(lower(trim(k.nmkabkota)), '^kabupaten +', '')
                    )
                END AS region
                FROM units u
            ), regions AS (
                SELECT region, min(idupt) AS idupt FROM candidates
                WHERE region IS NOT NULL GROUP BY region HAVING count(*) = 1
            ), vehicles AS (
                SELECT r.idupt, count(*) AS kendaraan,
                       count(*) FILTER (WHERE w.akhirskp < CURRENT_DATE
                           AND coalesce(w.insidentil, 'N') = 'N') AS menunggak
                FROM masterwp w
                LEFT JOIN regions r ON r.region = w.idkabkokta
                WHERE w.status = '1'
                GROUP BY r.idupt
            ), deposits AS (
                SELECT h.idupt, sum(d.nilaists) AS setoran
                FROM transsts h JOIN transstsdet d ON d.idsts = h.idsts
                WHERE h.tglsts >= date_trunc('year', CURRENT_DATE)
                  AND h.tglsts < CURRENT_DATE + 1
                GROUP BY h.idupt
            )
            SELECT u.idupt, coalesce(nullif(nullif(trim(u.akroupt), ''), '-'), u.nmupt) AS upt,
                   coalesce(v.kendaraan, 0) AS kendaraan, coalesce(v.menunggak, 0) AS menunggak,
                   coalesce(d.setoran, 0) AS setoran, CURRENT_DATE AS tanggal
            FROM units u
            FULL JOIN vehicles v ON v.idupt = u.idupt
            LEFT JOIN deposits d ON d.idupt = u.idupt
            ORDER BY u.idupt NULLS LAST
        """)
        return [dict(row) for row in self.db.execute(query).mappings()]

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
