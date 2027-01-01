-- Read-only. Same default date and NoKohir eligibility as available-payments.
WITH params AS (
    SELECT 21945 AS idsts, 26053538 AS idkohir
), components AS (
    SELECT idkohir, nokohir, nourut FROM transpembayaran JOIN params USING (idkohir)
    UNION
    SELECT idkohir, nokohir, nourut FROM transstshistory JOIN params USING (idkohir)
), checks AS (
    SELECT r.idsts, r.idkohir, c.nokohir, c.nourut, p.idbayar,
           t.tglsts, h.tglbayar, t.idupt AS upt_sts, p.idbend, h.bendaharaid,
           b.idupt AS upt_bendahara, b.uptidkoord, k.ntpd,
           p.keterangan AS seri_payment, h.keterangan AS seri_history,
           v.koderek, h.sts, h.stsdenda, h.jmlbayar, h.jmlbayardenda,
           concat_ws(' | ',
               CASE WHEN t.idsts IS NULL THEN 'STS tidak ditemukan' END,
               CASE WHEN k.ntpd IS NULL THEN 'NTPD tidak ditemukan' END,
               CASE WHEN h.nokohir IS NULL THEN 'History tidak ditemukan' END,
               CASE WHEN h.nokohir IS NOT NULL THEN nullif(concat_ws(' | ',
                   CASE WHEN (h.tglbayar = t.tglsts) IS NOT TRUE THEN 'Tanggal berbeda' END,
                   CASE WHEN h.transaksi IS DISTINCT FROM 'T' THEN 'Transaksi bukan T' END,
                   CASE WHEN (right(h.keterangan,8) <> '00000000') IS NOT TRUE THEN 'Seri kosong/default' END,
                   CASE WHEN NOT EXISTS (
                       SELECT 1 FROM transstshistory x JOIN vw_bend z ON z.idbend=x.bendaharaid
                       WHERE x.nokohir=h.nokohir AND (z.idupt=t.idupt OR z.uptidkoord=t.idupt)
                   ) THEN 'UPT bendahara/koordinator tidak cocok' END,
                   CASE WHEN NOT EXISTS (
                       SELECT 1 FROM vw_penetapanomzet a
                       WHERE a.nokohir=h.nokohir AND left(a.koderek,5)='4.1.1'
                   ) THEN 'Rekening bukan 4.1.1 atau tidak ditemukan' END
               ), '') END
           ) AS hambatan
    FROM params r
    LEFT JOIN components c ON c.idkohir=r.idkohir
    LEFT JOIN transsts t ON t.idsts=r.idsts
    LEFT JOIN transdatakohir k ON k.idkohir=r.idkohir
    LEFT JOIN transpembayaran p ON (p.idkohir,p.nokohir,p.nourut)=(c.idkohir,c.nokohir,c.nourut)
    LEFT JOIN transstshistory h ON (h.idkohir,h.nokohir,h.nourut)=(c.idkohir,c.nokohir,c.nourut)
    LEFT JOIN vw_bend b ON b.idbend=coalesce(h.bendaharaid,p.idbend)
    LEFT JOIN vw_penetapanomzet v ON (v.idkohir,v.nokohir)=(c.idkohir,c.nokohir)
)
SELECT nokohir, koderek, upt_sts, idbend, bendaharaid, upt_bendahara, uptidkoord,
       CASE WHEN hambatan <> '' THEN hambatan WHEN sts IS NOT NULL THEN 'Sudah masuk STS'
            WHEN jmlbayar > CASE WHEN left(koderek,8)='4.1.1.01' THEN -1 ELSE 0 END
            THEN 'LOLOS' ELSE 'Nominal pokok tidak memenuhi syarat' END AS hasil_pokok,
       CASE WHEN hambatan <> '' THEN hambatan WHEN stsdenda IS NOT NULL THEN 'Denda sudah disetor'
            WHEN jmlbayardenda > 0 THEN 'LOLOS' ELSE 'Tidak ada denda' END AS hasil_denda,
       idsts, idkohir, nourut, idbayar, tglsts, tglbayar, ntpd, seri_payment, seri_history,
       sts, stsdenda, jmlbayar, jmlbayardenda
FROM checks ORDER BY nokohir, nourut;
