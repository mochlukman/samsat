"""PKB warning letters belong to the kohir, independently of STPD billing."""
from datetime import timedelta

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.core.exceptions import DatabaseConflictError
from app.domain.repositories.penagihan_repository import PenagihanRepository

# Limit the charge lookup to open kohirs and those with letter history.
# Older assessments without linked charges use the registered revenue account.
CASES = """
WITH candidates AS (
    SELECT idkohir FROM transpenetapan
    WHERE statbayar IN ('N','0') AND tgljatuhtempo < :soon
    UNION SELECT idkohir FROM suratteguranhist
), assessments AS (
    SELECT p.*, coalesce(
        (SELECT bool_or(t.transid = f.pkb) FROM transpendataandet t
         JOIN masterflow f ON f.kdflow = p.kdflow
         WHERE t.idpenetapan = p.idpenetapan AND t.transid NOT IN ('','0')),
        j.kdrek LIKE '4.1.1.01%'
    ) AS pkb
    FROM candidates c JOIN transpenetapan p USING (idkohir)
    JOIN masterwpdata d ON d.idwpdata = p.idwpdata
    JOIN masterjnspendapatan j ON j.idjnsd = d.idjnsd
), bills AS (
    SELECT idkohir, min(nokohir) FILTER (WHERE pkb) AS nokohir,
        min(tglpenetapan) FILTER (WHERE pkb) AS penetapan,
        min(tgljatuhtempo) FILTER (WHERE pkb) AS tempo,
        min(masaawal) FILTER (WHERE pkb) AS awal,
        max(masaakhir) FILTER (WHERE pkb) AS akhir,
        bool_or(statbayar IN ('N','0')) AS unpaid,
        max(tglbayar) AS bayar,
        sum(tarifpajak + coalesce(kenaikan,0)) AS pokok,
        sum(coalesce(denda,0)) AS denda,
        sum(coalesce(jmlbayar,0)) AS dibayar
    FROM assessments GROUP BY idkohir HAVING bool_or(pkb)
), cases AS (
    SELECT b.*, k.idupt, w.objekbadanno AS nopol, w.nopollama,
        coalesce(nullif(w.namapemilik,''), w.namabadan) AS pemilik,
        w.alamat, w.tglhapus IS NOT NULL AS nonaktif,
        coalesce(h.jumlah,0) AS jumlah,
        CASE WHEN NOT unpaid THEN 'Lunas'
             WHEN tempo < :past THEN 'Teguran'
             WHEN tempo <= :today THEN 'Jatuh Tempo'
             WHEN tempo < :soon THEN 'Peringatan'
             ELSE '' END AS status
    FROM bills b JOIN transdatakohir k USING (idkohir)
    JOIN masterwp w ON w.idwp = k.idwp
    LEFT JOIN (SELECT idkohir, count(*) AS jumlah FROM suratteguranhist GROUP BY idkohir) h USING (idkohir)
    WHERE (:global_scope OR k.idupt = :upt)
      AND (h.jumlah > 0 OR (unpaid AND tempo < :soon))
)
"""

FIELDS = {
    "nopol": "replace(nopol,' ','')", "lama": "replace(nopollama,' ','')",
    "pemilik": "pemilik", "alamat": "alamat", "skp": "nokohir",
    "penetapan": "penetapan", "tempo": "tempo",
}


class PenagihanRepositoryImpl(PenagihanRepository):
    def __init__(self, db, upt, global_scope, today):
        self.db = db
        self.params = dict(upt=upt, global_scope=global_scope, today=today,
                           soon=today + timedelta(days=7), past=today - timedelta(days=7))

    def rows(self, sql, **params):
        return [dict(row) for row in self.db.execute(text(sql), {**self.params, **params}).mappings()]

    def search(self, field, value, page, limit, exact):
        condition = ""
        if value:
            column = FIELDS[field]
            if field in ("nopol", "lama"):
                value = value.replace(" ", "")
            if exact or field in ("penetapan", "tempo"):
                condition = f" WHERE lower(cast({column} AS text)) = lower(:value)"
            else:
                condition = f" WHERE strpos(lower({column}), lower(:value)) > 0"
        rows = self.rows(CASES + """
            SELECT *, count(*) OVER () AS total FROM cases
        """ + condition + " ORDER BY penetapan DESC NULLS LAST, idkohir DESC LIMIT :limit OFFSET :offset",
                         value=value, limit=limit, offset=(page - 1) * limit)
        total = rows[0]["total"] if rows else 0
        if not rows and page > 1:
            # An empty page has no window count. Keep the filtered total available.
            total = self.rows(CASES + " SELECT count(*) AS total FROM cases" + condition, value=value)[0]["total"]
        return {"items": rows, "total": total}

    def get(self, key, lock=False):
        if lock:
            self.rows("""SELECT idpenetapan FROM transpenetapan p JOIN transdatakohir k USING(idkohir)
                         WHERE idkohir=:key AND (:global_scope OR k.idupt=:upt) FOR UPDATE""", key=key)
        rows = self.rows(CASES + " SELECT * FROM cases WHERE idkohir=:key", key=key)
        return rows[0] if rows else None

    def history(self, key):
        return self.rows("""SELECT idsurat, nomor, jenis, tanggal, nourut FROM suratteguranhist
                            WHERE idkohir=:key ORDER BY nourut DESC, idsurat DESC""", key=key)

    def employees(self):
        return self.rows("""SELECT idpegawai, nama, nip, jabatan FROM masterpegawai
                            WHERE status='1' AND (:global_scope OR idupt=:upt) ORDER BY nama""")

    def report(self, start, end):
        return self.rows(CASES + """
            SELECT c.*, s.nomor, s.tanggal, s.jenis, s.nourut FROM cases c
            JOIN suratteguranhist s USING (idkohir)
            WHERE s.tanggal >= :start AND s.tanggal < :end ORDER BY s.tanggal, s.nomor
        """, start=start, end=end)

    def write(self, key, letter_id, payload, userid):
        params = dict(key=key, letter_id=letter_id, userid=userid)
        if payload is None:
            sql = "DELETE FROM suratteguranhist WHERE idkohir=:key AND idsurat=:letter_id"
        else:
            params.update(payload)
            if letter_id is None:
                sql = """INSERT INTO suratteguranhist (idkohir, nomor, jenis, tanggal, nourut, created_by)
                         VALUES (:key,:nomor,:jenis,:tanggal,:nourut,:userid)"""
            else:
                sql = """UPDATE suratteguranhist SET nomor=:nomor, jenis=:jenis, tanggal=:tanggal,
                         nourut=:nourut, updated_by=:userid, updated_at=now()
                         WHERE idkohir=:key AND idsurat=:letter_id"""
        try:
            rows = self.rows(sql + " RETURNING idsurat", **params)
            if not rows:
                self.db.rollback()
                return None
            self.db.commit()
            return rows[0]
        except IntegrityError as exc:
            self.db.rollback()
            if getattr(getattr(exc.orig, "diag", None), "constraint_name", None) == "uq_teguran_nomor":
                raise DatabaseConflictError("Nomor surat sudah digunakan.") from exc
            raise
