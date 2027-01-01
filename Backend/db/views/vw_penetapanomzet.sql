-- public.vw_penetapanomzet source

CREATE OR REPLACE VIEW public.vw_penetapanomzet
AS SELECT b.idwp AS wpid,
    b.objekbadanno,
    b.namabadan,
    b.namapemilik,
    b.alamatbadan,
    b.kota,
    b.kecamatan,
    b.kelurahan,
    b.kodepos,
    b.idjnsd,
    o.masaawal,
    o.masaakhir,
    o.uruttgl,
    b.namajenispendapatan AS jenis,
    o.nokohir,
    o.tglpenetapan,
    o.tgljatuhtempo,
    o.tarifpajak AS pajak,
    o.statbayar,
    o.jmlbayar,
    COALESCE(o.jmlbayar, 0::numeric) AS jbayar,
    o.jmlkurangbayar,
    COALESCE(o.jmlkurangbayar, 0::numeric) AS jkurang,
    o.denda,
    COALESCE(o.denda, 0::numeric) AS jdenda,
    o.kenaikan,
    COALESCE(o.kenaikan, 0::numeric) AS jkenaikan,
    b.parentid,
    b.koderek,
    b.omzetbase,
    b.flagjenispensapatan AS flagjenispendapatan,
    b.nosah1,
    b.tglsah1,
    b.nosah2,
    b.tglsah2,
    b.nosah3,
    b.tglsah3,
    b.nosah4,
    b.tglsah4,
    b.kdguna AS vwguna,
        CASE
            WHEN o.statbayar = 'N'::bpchar THEN
            CASE
                WHEN COALESCE(o.jmlbayar, 0::numeric) > 0::numeric THEN 'Bayar'::text
                ELSE ''::text
            END
            ELSE 'Lunas'::text
        END AS n_ispaid,
        CASE
            WHEN o.statbayar = 'Y'::bpchar THEN 'Lunas'::text
            ELSE
            CASE
                WHEN o.tgljatuhtempo >= CURRENT_DATE THEN ''::text
                ELSE 'Jatuh Tempo'::text
            END
        END AS jatuhtempo,
        CASE
            WHEN o.statbayar = 'N'::bpchar THEN
            CASE
                WHEN CURRENT_DATE >= o.tgljatuhtempo THEN
                CASE
                    WHEN (CURRENT_DATE - '7 days'::interval) > o.tgljatuhtempo THEN 'Teguran'::text
                    ELSE 'Jatuh Tempo'::text
                END
                ELSE
                CASE
                    WHEN (CURRENT_DATE + '7 days'::interval) > o.tgljatuhtempo THEN 'Peringatan'::text
                    ELSE ''::text
                END
            END
            ELSE ''::text
        END AS peringatan,
    o.tarifpajak + COALESCE(o.denda, 0::numeric) + COALESCE(o.kenaikan, 0::numeric) AS harusbayar,
    o.tglbayar,
    b.omzetid,
    b.tglhapus,
    o.idkohir,
    0 AS teguran,
    o.tglkurangbayar,
    'Aktif'::text AS aktif,
    b.idgroupusaha AS groupid,
    b.idlokasi AS lokid,
    b.kdplat AS vwplat,
    COALESCE(b.vw_al_pemilik, '----'::character varying::text) AS vwap,
    b.obn,
    o.kdflow,
    ( SELECT f.nmflow
           FROM masterflow f
          WHERE f.kdflow::text = o.kdflow::text
         LIMIT 1) AS vw_flow,
    ( SELECT s.sts
           FROM transstshistory s
          WHERE s.sts IS NOT NULL AND s.nokohir::text = o.nokohir::text AND s.idkohir = o.idkohir
         LIMIT 1) AS ceksts,
    ( SELECT s.stsdenda
           FROM transstshistory s
          WHERE s.stsdenda IS NOT NULL AND s.nokohir::text = o.nokohir::text AND s.idkohir = o.idkohir
         LIMIT 1) AS cekstsdenda,
    ( SELECT k.idupt
           FROM transdatakohir k
          WHERE k.idkohir = o.idkohir
         LIMIT 1) AS ownerskr,
    b.idkecamatan AS lokasikend,
    b.insidentil AS vwins,
    ( SELECT k.idupt
           FROM transdatakohir k
          WHERE k.idkohir = o.idkohir
         LIMIT 1) AS nmownerskr,
    ( SELECT
                CASE
                    WHEN k.validjr IS NULL THEN 'Belum'::text
                    ELSE 'Valid'::text
                END AS "case"
           FROM transdatakohir k
          WHERE k.idkohir = o.idkohir
         LIMIT 1) AS vwvjr,
    ( SELECT
                CASE
                    WHEN k.validpol IS NULL THEN 'Belum'::text
                    ELSE 'Valid'::text
                END AS "case"
           FROM transdatakohir k
          WHERE k.idkohir = o.idkohir
         LIMIT 1) AS vwvpol,
    ( SELECT u.akronim
           FROM masterkecamatan k
             JOIN masterkabkota u ON u.idkabkota = k.idkabkota
          WHERE k.idkecamatan = b.idkecamatan
         LIMIT 1) AS nmlokasikend,
    o.updated_at::date AS tglproses,
    COALESCE(o.opsid, '0000'::character varying) AS vwopsid,
    COALESCE(o.opsprov, 0::numeric) AS vwopsprov,
    COALESCE(o.opskota, 0::numeric) AS vwopskota,
    COALESCE(o.dendaopsprov, 0::numeric) AS vwdendaopsprov,
    COALESCE(o.dendaopskota, 0::numeric) AS vwdendaopskota,
    COALESCE(b.vw_al_usaha, ''::character varying::text) AS vwau,
    o.idwpdata AS objekbadanid,
    o.idpenetapan
   FROM transpenetapan o
     LEFT JOIN vw_obyekbadan b ON o.idwpdata = b.idwpdata;

-- Permissions

ALTER TABLE public.vw_penetapanomzet OWNER TO postgres;
GRANT ALL ON TABLE public.vw_penetapanomzet TO postgres;
