from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.domain.repositories.jasa_raharja_repository import JasaRaharjaRepository


# Match both keys: an SKP can contain PKB, PNBP and JR assessments.
PAYMENTS = text("""
    SELECT s.idkohir AS skp, s.jmlbayar-coalesce(a.kenaikan,0) AS pokok,
        s.jmlbayardenda AS denda, a.masaawal, a.masaakhir,
        w.idwp, CASE WHEN w.objekbadanno=w.idwp::text THEN
            (SELECT h.objekbadanno FROM masterhistory h WHERE h.idwp=w.idwp
             ORDER BY h.dateupdhist DESC NULLS LAST, h.idhistory DESC LIMIT 1)
            ELSE w.objekbadanno END AS nopol,
        w.nopollama, w.kdplat, w.jnskendid, w.modelid, w.cylinder AS cc,
        w.norangka, w.nomesin, w.tahunbuat, w.namabadan AS nama, w.alamat,
        coalesce(nullif(w.merk,''),m.nmmerk) AS merk, w.warna,
        coalesce(nullif(w.bbm,''),fuel.namabbm) AS bbm, w.nikpemilik, w.notelppemilik,
        pl.platjr, f.flowjr, j.kodejr AS jenis, r.nmjnspendapatan AS gol,
        (SELECT kodejr FROM jnsjr WHERE keterangan=r.nmjnspendapatan
         ORDER BY jnsjrid LIMIT 1) AS kode,
        (k.ntpd IS NULL AND right(coalesce(k.keterangan,''),8)='00000000') AS batal
    FROM transpembayaran s
    JOIN masterbendahara b ON b.idbend=s.idbend
    JOIN masterpegawai p ON p.idpegawai=b.idpegawai
    JOIN masterupt u ON u.idupt=p.idupt
    JOIN transdatakohir k ON k.idkohir=s.idkohir
    JOIN transpenetapan a ON a.idkohir=s.idkohir
        AND coalesce(nullif(trim(a.nokohir),''),a.idkohir::text)=s.nokohir
    JOIN masterwpdata d ON d.idwpdata=a.idwpdata
    JOIN masterjnspendapatan r ON r.idjnsd=d.idjnsd
    JOIN infopemda i ON i.pemdaid='jasaraharja' AND left(r.kdrek,8)=left(i.paramvalue,8)
    JOIN masterwp w ON w.idwp=d.idwp
    LEFT JOIN jnsplat pl ON pl.kdplat=w.kdplat
    LEFT JOIN masterflow f ON f.kdflow=a.kdflow
    LEFT JOIN jnskendaraan v ON v.jnskendid=w.jnskendid
    LEFT JOIN jnsjr j ON j.jnsjrid=v.jnsjrid
    LEFT JOIN mastermerk m ON m.idmerk=w.idmerk
    LEFT JOIN masterbbm fuel ON fuel.kodebbm=w.kodebbm
    WHERE s.tglbayar>=:day AND s.tglbayar<:tomorrow AND u.idkabkota=:area
      AND (:bend IS NULL OR s.idbend=:bend)
    ORDER BY a.masaakhir NULLS FIRST, s.idkohir, s.idbayar
""")


class JasaRaharjaRepositoryImpl(JasaRaharjaRepository):
    def __init__(self, db: Session):
        self.db = db

    def get_options(self, area: int | None) -> list[dict]:
        rows = self.db.execute(text("""
            SELECT k.idkabkota, k.nmkabkota, active.idbend, active.nama
            FROM masterkabkota k
            LEFT JOIN (
                SELECT u.idkabkota, b.idbend, p.nama
                FROM masterbendahara b
                JOIN masterpegawai p ON p.idpegawai=b.idpegawai
                JOIN masterupt u ON u.idupt=p.idupt
                WHERE p.status='1' AND b.status='1'
            ) active ON active.idkabkota=k.idkabkota
            WHERE k.status='1' AND (:area IS NULL OR k.idkabkota=:area)
            ORDER BY k.nmkabkota, active.nama
        """), {"area": area}).mappings()
        return [dict(row) for row in rows]

    def get_payments(self, day: date, area: int, bend: int | None) -> list[dict]:
        params = dict(day=day, tomorrow=day + timedelta(days=1), area=area, bend=bend)
        return [dict(row) for row in self.db.execute(PAYMENTS, params).mappings()]

    def get_history(self, area: int) -> list[dict]:
        rows = self.db.execute(text("""
            SELECT h.updated_at AS tanggal, h.updated_by AS petugas, w.objekbadanno AS nopol,
                h.idkohir AS skp, h.tglpenetapan, h.tarifpajak AS awal, a.tarifpajak AS pokok,
                h.denda AS denda_awal, a.denda, h.tglkurangbayar AS tgl_awal,
                a.tglkurangbayar AS tgl_edit
            FROM transhistpenetapan h
            JOIN transpenetapan a ON a.idpenetapan=h.idpenetapan AND a.idkohir=h.idkohir
            JOIN transdatakohir k ON k.idkohir=a.idkohir
            JOIN masterupt u ON u.idupt=k.idupt
            JOIN masterwp w ON w.idwp=k.idwp
            WHERE u.idkabkota=:area AND (h.tarifpajak IS DISTINCT FROM a.tarifpajak
                OR coalesce(h.denda,0)<>coalesce(a.denda,0)
                OR h.tglkurangbayar IS DISTINCT FROM a.tglkurangbayar)
            ORDER BY h.updated_at DESC, h.idhistpenetapan DESC
        """), {"area": area}).mappings()
        return [dict(row) for row in rows]

    def get_send_parameters(self) -> tuple[set[Decimal], str | None]:
        annual = set(self.db.scalars(text("""
            SELECT nilaitarif FROM mastertarif WHERE kdjnstarif LIKE '90%' AND namatarif='12 Bulan'
        """)))
        unit = self.db.scalar(text("SELECT unit FROM infopemda WHERE pemdaid='jasaraharja'"))
        return annual, unit
