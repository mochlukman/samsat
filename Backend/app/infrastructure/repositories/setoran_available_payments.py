from sqlalchemy import text


# Eligibility is per NoKohir, but amounts and display fields belong to the
# specific (NoKohir, SubKohir) assessment. Payment IDs only enrich the response.
_PAYMENTS = """
WITH candidates AS MATERIALIZED (
    SELECT s.nokohir, s.nourut, s.idkohir, s.keterangan, s.sts, s.stsdenda,
           s.jmlbayar, s.jmlbayardenda
    FROM transstshistory s
    WHERE {selection} AND s.transaksi = 'T'
      AND right(s.keterangan, 8) <> '00000000'
      AND ((s.sts IS NULL AND s.jmlbayar > -1)
           OR (s.stsdenda IS NULL AND s.jmlbayardenda > 0))
      AND EXISTS (
          SELECT 1 FROM transdatakohir k
          WHERE k.idkohir = s.idkohir AND k.ntpd IS NOT NULL
      )
      AND s.nokohir IN (
          SELECT x.nokohir FROM transstshistory x
          JOIN vw_bend b ON b.idbend = x.bendaharaid
          WHERE b.idupt = :idupt OR b.uptidkoord = :idupt
      )
), assessments AS MATERIALIZED (
    -- Fetch every assessment for the candidate keys before checking the account.
    -- A different sub-assessment may qualify the entire NoKohir.
    SELECT v.nokohir, v.idkohir, v.koderek, v.jenis, v.namabadan, v.masaawal,
           v.idjnsd, v.obn, v.wpid, v.vwopsprov, v.vwopskota,
           v.vwdendaopsprov, v.vwdendaopskota
    FROM (SELECT DISTINCT nokohir FROM candidates) c
    JOIN vw_penetapanomzet v ON v.nokohir = c.nokohir
), eligible AS (
    SELECT s.*,
           v.koderek, v.jenis, v.namabadan, v.masaawal, v.idjnsd,
           CASE WHEN v.obn = CAST(v.wpid AS text) THEN COALESCE((
               SELECT h.objekbadanno || '<br />nopol lama'
               FROM masterhistory h
               WHERE h.idwp = v.wpid
               ORDER BY h.dateupdhist DESC NULLS LAST, h.idhistory DESC
               LIMIT 1
           ), '') ELSE v.obn END AS nopol,
           CASE WHEN v.vwopsprov + v.vwopskota = 0
                THEN s.jmlbayar ELSE v.vwopsprov END AS pokok,
           CASE WHEN v.vwdendaopsprov + v.vwdendaopskota = 0
                THEN s.jmlbayardenda ELSE v.vwdendaopsprov END AS denda
    FROM candidates s
    LEFT JOIN assessments v
      ON v.nokohir = s.nokohir AND v.idkohir = s.idkohir
    WHERE s.nokohir IN (
        SELECT a.nokohir FROM assessments a
        WHERE left(a.koderek, 5) = '4.1.1'
    )
)
SELECT DISTINCT e.nokohir, e.nokohir || part.marker || e.nourut AS payment_key,
       e.keterangan AS noseri, e.idkohir, e.nopol, e.namabadan AS pemilik,
       e.masaawal, e.jenis AS jenis_kendaraan, e.koderek AS kdrek,
       part.jenis_tarif, COALESCE(part.amount, 0) AS jumlah,
       part.idjnsd, p.idbayar
FROM eligible e
LEFT JOIN transpembayaran p
  ON p.nokohir = e.nokohir AND p.idkohir = e.idkohir AND p.nourut = e.nourut
LEFT JOIN masterjnspendapatan j ON j.idjnsd = e.idjnsd
LEFT JOIN masterjnspendapatan d ON CAST(d.idjnsd AS text) = j.rekeningdenda
CROSS JOIN LATERAL (VALUES
    ('p', 'pokok', e.pokok, e.idjnsd,
     e.sts IS NULL AND e.jmlbayar > CASE WHEN left(e.koderek, 8) = '4.1.1.01' THEN -1 ELSE 0 END),
    ('d', 'denda', e.denda, d.idjnsd, e.stsdenda IS NULL AND e.jmlbayardenda > 0)
) AS part(marker, jenis_tarif, amount, idjnsd, available)
WHERE part.available
ORDER BY noseri, e.idkohir, kdrek NULLS FIRST, part.jenis_tarif DESC, payment_key
"""

AVAILABLE_PAYMENTS = text(_PAYMENTS.format(selection="s.tglbayar = :tglbayar"))
SELECTED_PAYMENTS = text(_PAYMENTS.format(
    selection="s.tglbayar <= :tglsts AND s.nokohir = ANY(:keys)"
))
