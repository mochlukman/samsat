-- Realisasi pendapatan daerah; konversi dari SP_LRPPD_DAERAH dan
-- SP_LRP_END_DAERAH pada SQL Server esamsat_malut.
--
-- p_idtahu mempertahankan mode legacy: S = seluruh penerimaan,
-- K = bagian kota, selain itu = bagian provinsi (dengan fallback ke
-- seluruh penerimaan bila pembagian ops bernilai nol).
-- Parameter yang memengaruhi hasil hanya mode/pegawai, UPT, dan periode.
DROP FUNCTION IF EXISTS public.sp_realisasipendapatan(
    varchar,bigint,varchar,varchar,varchar,varchar,varchar,timestamp,
    char,integer,varchar,varchar,integer,integer,date,date,integer
);
DROP FUNCTION IF EXISTS public.sp_realisasipendapatan(varchar,varchar,integer,integer,integer);

CREATE OR REPLACE FUNCTION public.sp_realisasipendapatan(
    p_idtahu varchar DEFAULT 'P',
    p_alamat varchar DEFAULT '',
    p_bln1 integer DEFAULT 1,
    p_bln2 integer DEFAULT 2,
    p_thn integer DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::integer
)
RETURNS TABLE (
    rek varchar, nmrek varchar, ini numeric, sdseb numeric, sdini numeric,
    trg numeric, jseb bigint, jini bigint, head varchar, flag varchar,
    parent varchar, prefix varchar, jab varchar, nama varchar, nip varchar,
    pkt varchar, kota varchar, ibu varchar
)
LANGUAGE plpgsql
SECURITY INVOKER
AS $function$
DECLARE
    v_ops char(1) := upper(left(coalesce(p_idtahu, 'P'), 1));
    v_upt bigint;
    v_jab varchar := '';
    v_nama varchar := '';
    v_nip varchar := '';
    v_pkt varchar := '';
    v_kota varchar := '';
    v_ibu varchar := '';
    v_idbuat bigint;
    v_tahun integer := coalesce(p_thn, extract(year from current_date)::integer);
BEGIN
    IF coalesce(p_idtahu, '') ~ '^\D\d+$' THEN
        v_idbuat := substring(p_idtahu FROM 2)::bigint;
    END IF;
    IF coalesce(p_bln1, 0) NOT BETWEEN 1 AND 12
       OR coalesce(p_bln2, 0) NOT BETWEEN 1 AND 12
       OR p_bln2 < p_bln1
       OR v_tahun NOT BETWEEN 1900 AND 9999 THEN
        RAISE EXCEPTION 'Periode laporan tidak valid: bulan %-%, tahun %', p_bln1, p_bln2, v_tahun
            USING ERRCODE = '22023';
    END IF;

    IF nullif(trim(coalesce(p_alamat, '')), '') IS NOT NULL
       AND trim(p_alamat) ~ '^\d+$' THEN
        v_upt := trim(p_alamat)::bigint;
    END IF;

    SELECT coalesce(mp.jabatan, ''), coalesce(mp.nama, ''), coalesce(mp.nip, ''),
           coalesce(mp.pangkat, ''), coalesce(mk.nmkabkota, ''), coalesce(mk.nmkabkota, '')
      INTO v_jab, v_nama, v_nip, v_pkt, v_kota, v_ibu
      FROM public.masterpegawai mp
      LEFT JOIN public.masterupt mu ON mu.idupt = mp.idupt
      LEFT JOIN public.masterkabkota mk ON mk.idkabkota = mu.idkabkota
     WHERE mp.idpegawai = v_idbuat
     LIMIT 1;

    -- SP_LRP_END_DAERAH mengambil KOTA/IBU dari UPT laporan (@alamat1),
    -- bukan dari UPT pegawai penandatangan.
    IF v_upt IS NOT NULL THEN
        SELECT coalesce(mk.nmkabkota, ''), coalesce(mk.nmkabkota, '')
          INTO v_kota, v_ibu
          FROM public.masterupt mu
          LEFT JOIN public.masterkabkota mk ON mk.idkabkota = mu.idkabkota
         WHERE mu.idupt = v_upt
         LIMIT 1;
    ELSE
        v_kota := '';
        v_ibu := '';
    END IF;

    -- The SQL Server procedure materializes #pra from SetoranHist joined to
    -- vw_penetapanomzet. The PostgreSQL equivalents are transpembayaran and
    -- vw_penetapanomzet; the NTPD cleanup is applied before aggregation.
    RETURN QUERY
    WITH pra AS MATERIALIZED (
        SELECT
            pay.nokohir, pay.idkohir, pay.tglbayar, pay.jmlbayar,
            pay.jmlbayardenda, pay.keterangan, pay.idbend,
            o.idjnsd AS usaha_badan, o.koderek AS rek,
            o.vwopsprov, o.vwopskota, o.vwdendaopsprov, o.vwdendaopskota,
            j.rekeningdenda
        FROM public.transpembayaran pay
        JOIN public.vw_bend vb ON vb.idbend = pay.idbend
        LEFT JOIN public.vw_penetapanomzet o
          ON o.nokohir = pay.nokohir AND o.idkohir = pay.idkohir
        LEFT JOIN public.masterjnspendapatan j ON j.idjnsd = o.idjnsd
        WHERE left(coalesce(o.jenis, ''), 3) IN ('PKB', 'BBN')
          AND (v_upt IS NULL OR vb.idupt = v_upt)
          AND extract(year FROM pay.tglbayar) = v_tahun
          AND NOT EXISTS (
              SELECT 1
                FROM public.transdatakohir dk
                JOIN public.transpembayaran bad
                  ON bad.idkohir = dk.idkohir
               WHERE dk.idkohir = pay.idkohir
                 AND dk.ntpd IS NULL
                 AND right(coalesce(bad.keterangan, ''), 8) = '00000000'
          )
    ), amounts AS (
        SELECT p.usaha_badan::integer AS idjnsd, 'P'::varchar AS jns, p.rek::varchar AS rek,
               sum(CASE WHEN v_ops = 'S' THEN jmlbayar
                        WHEN v_ops = 'K' THEN vwopskota
                        WHEN coalesce(vwopsprov, 0) + coalesce(vwopskota, 0) = 0 THEN jmlbayar
                        ELSE vwopsprov END) FILTER (WHERE extract(month FROM tglbayar) BETWEEN p_bln1 AND p_bln2 - 1) AS sdseb,
               sum(CASE WHEN v_ops = 'S' THEN jmlbayar
                        WHEN v_ops = 'K' THEN vwopskota
                        WHEN coalesce(vwopsprov, 0) + coalesce(vwopskota, 0) = 0 THEN jmlbayar
                        ELSE vwopsprov END) FILTER (WHERE extract(month FROM tglbayar) = p_bln2) AS ini,
               count(*) FILTER (WHERE extract(month FROM tglbayar) BETWEEN p_bln1 AND p_bln2 - 1) AS dummy
          FROM pra p GROUP BY p.usaha_badan, p.rek
        UNION ALL
        SELECT p.rekeningdenda::integer, 'D'::varchar,
               md.kdrek::varchar,
               sum(CASE WHEN v_ops = 'S' THEN jmlbayardenda
                        WHEN v_ops = 'K' THEN vwdendaopskota
                        WHEN coalesce(vwdendaopsprov, 0) + coalesce(vwdendaopskota, 0) = 0 THEN jmlbayardenda
                        ELSE vwdendaopsprov END) FILTER (WHERE extract(month FROM tglbayar) BETWEEN p_bln1 AND p_bln2 - 1),
               sum(CASE WHEN v_ops = 'S' THEN jmlbayardenda
                        WHEN v_ops = 'K' THEN vwdendaopskota
                        WHEN coalesce(vwdendaopsprov, 0) + coalesce(vwdendaopskota, 0) = 0 THEN jmlbayardenda
                        ELSE vwdendaopsprov END) FILTER (WHERE extract(month FROM tglbayar) = p_bln2),
               count(*) FILTER (WHERE extract(month FROM tglbayar) BETWEEN p_bln1 AND p_bln2 - 1)
          FROM pra p
          JOIN public.masterjnspendapatan md ON md.idjnsd = p.rekeningdenda::integer
         WHERE p.rekeningdenda IS NOT NULL
         GROUP BY p.rekeningdenda, md.kdrek
    ), counts AS (
        SELECT idjnsd, jns,
               count(*) FILTER (WHERE pay_month BETWEEN p_bln1 AND p_bln2 - 1)::bigint AS jseb,
               count(*) FILTER (WHERE pay_month = p_bln2)::bigint AS jini
          FROM (
              SELECT DISTINCT q.usaha_badan::integer AS idjnsd, 'P'::varchar AS jns, q.rek, q.idwp, q.pay_month
                FROM (SELECT p.usaha_badan, p.rek, o.wpid AS idwp, extract(month FROM p.tglbayar) AS pay_month
                        FROM pra p JOIN public.vw_penetapanomzet o
                          ON o.nokohir = p.nokohir AND o.idkohir = p.idkohir) q
              UNION
              SELECT DISTINCT p.rekeningdenda::integer, 'D'::varchar, md.kdrek, o.wpid, extract(month FROM p.tglbayar)
                FROM pra p JOIN public.masterjnspendapatan md ON md.idjnsd = p.rekeningdenda::integer
                JOIN public.vw_penetapanomzet o ON o.nokohir = p.nokohir AND o.idkohir = p.idkohir
               WHERE p.rekeningdenda IS NOT NULL
          ) x GROUP BY idjnsd, jns
    ), lines AS MATERIALIZED (
        SELECT j.kdrek::varchar AS rek, j.nmjnspendapatan::varchar AS nmrek,
               coalesce(a.ini, 0)::numeric AS ini, coalesce(a.sdseb, 0)::numeric AS sdseb,
               (coalesce(a.ini, 0) + coalesce(a.sdseb, 0))::numeric AS sdini,
               coalesce(t.targetnilai, 0)::numeric AS trg,
               coalesce(c.jseb, 0)::bigint AS jseb, coalesce(c.jini, 0)::bigint AS jini,
               CASE WHEN j.parentid IS NULL THEN 'H' ELSE 'D' END::varchar AS head,
               left(j.kdrek, 5)::varchar AS flag,
               CASE WHEN j.parentid IS NULL THEN '' ELSE left(j.kdrek, 9) END::varchar AS parent,
               CASE WHEN j.parentid IS NULL THEN '45' ELSE '46' END::varchar AS prefix
          FROM public.masterjnspendapatan j
          LEFT JOIN amounts a ON a.idjnsd = j.idjnsd
             AND a.jns = CASE WHEN j.stberharga = 'S' THEN 'D' ELSE 'P' END
          LEFT JOIN counts c ON c.idjnsd = j.idjnsd
             AND c.jns = CASE WHEN j.stberharga = 'S' THEN 'D' ELSE 'P' END
          LEFT JOIN LATERAL (
              SELECT t.targetnilai
                FROM public.targetpendapatan t
                JOIN public.masterjnspendapatan tj ON tj.idjnsd = t.idjnsd
               WHERE tj.kdrek = j.kdrek AND t.tahun = v_tahun
               ORDER BY t.idtargetd
               LIMIT 1
          ) t ON true
         WHERE j.status = '1'
           AND ((j.stberharga = 'N' AND j.kdrek NOT LIKE '4.9%')
             OR (j.stberharga = 'S' AND j.kdrek LIKE '4.1.4%' AND j.kdrek NOT LIKE '4.1.4.07.9%'))
    ), all_lines AS MATERIALIZED (
        SELECT * FROM lines
        UNION ALL
        SELECT r.kdrek::varchar, r.nmrek::varchar, 0::numeric, 0::numeric, 0::numeric,
               0::numeric, 0::bigint, 0::bigint, 'H'::varchar,
               left(r.kdrek, 5)::varchar,
               CASE WHEN r.idparent IS NULL THEN '' ELSE coalesce(pr.kdrek, '') END::varchar,
               '45'::varchar
          FROM public.masterrekd r
          LEFT JOIN public.masterrekd pr ON pr.idrekd = r.idparent
         WHERE r.status = '1' AND r.kdrek LIKE '4.1%'
           AND NOT EXISTS (SELECT 1 FROM lines l WHERE l.rek = r.kdrek)
    ), oke AS (
        SELECT l.*,
               CASE WHEN l.head = 'D' THEN l.ini
                    WHEN l.head = 'H' THEN coalesce((SELECT sum(x.ini) FROM all_lines x WHERE x.head='D' AND x.rek LIKE l.rek || '%'), l.ini)
                    ELSE l.ini END AS r_ini,
               CASE WHEN l.head = 'D' THEN l.sdseb
                    WHEN l.head = 'H' THEN coalesce((SELECT sum(x.sdseb) FROM all_lines x WHERE x.head='D' AND x.rek LIKE l.rek || '%'), l.sdseb)
                    ELSE l.sdseb END AS r_sdseb,
               CASE WHEN l.head = 'D' THEN l.sdini
                    WHEN l.head = 'H' THEN coalesce((SELECT sum(x.sdini) FROM all_lines x WHERE x.head='D' AND x.rek LIKE l.rek || '%'), l.sdini)
                    ELSE l.sdini END AS r_sdini,
               CASE WHEN l.head = 'D' THEN l.trg
                    WHEN l.head = 'H' THEN coalesce((SELECT sum(x.trg) FROM all_lines x WHERE x.head='D' AND x.rek LIKE l.rek || '%'), l.trg)
                    ELSE l.trg END AS r_trg,
               CASE WHEN l.head = 'D' THEN l.jseb
                    WHEN l.head = 'H' THEN coalesce((SELECT sum(x.jseb) FROM all_lines x WHERE x.head='D' AND x.rek LIKE l.rek || '%'), l.jseb)
                    ELSE l.jseb END AS r_jseb,
               CASE WHEN l.head = 'D' THEN l.jini
                    WHEN l.head = 'H' THEN coalesce((SELECT sum(x.jini) FROM all_lines x WHERE x.head='D' AND x.rek LIKE l.rek || '%'), l.jini)
                    ELSE l.jini END AS r_jini
          FROM all_lines l
    ), output_rows AS (
        SELECT k.rek,k.nmrek,k.r_ini,k.r_sdseb,k.r_sdini,k.r_trg,k.r_jseb::bigint,k.r_jini::bigint,k.head,k.flag,k.parent,''::varchar AS prefix FROM oke k
        UNION ALL
        SELECT 'X','JUMLAH TOTAL',sum(r_ini),sum(r_sdseb),sum(r_sdini),sum(r_trg),sum(r_jseb)::bigint,sum(r_jini)::bigint,'D','4.X.X','','' FROM oke
        UNION ALL
        SELECT '4.1.4.X','JUMLAH',sum(k.r_ini),sum(k.r_sdseb),sum(k.r_sdini),sum(k.r_trg),sum(k.r_jseb)::bigint,sum(k.r_jini)::bigint,'D','4.1.4','','' FROM oke k WHERE left(k.rek,5)='4.1.4'
    )
    SELECT o.rek,o.nmrek,o.r_ini,o.r_sdseb,o.r_sdini,o.r_trg,o.r_jseb,o.r_jini,
           o.head,o.flag,o.parent,o.prefix,v_jab,v_nama,v_nip,v_pkt,v_kota,v_ibu
      FROM output_rows o
     ORDER BY CASE WHEN o.rek='X' THEN 2 WHEN o.rek='4.1.4.X' THEN 1 ELSE 0 END, o.rek;
END;
$function$;

COMMENT ON FUNCTION public.sp_realisasipendapatan(varchar,varchar,integer,integer,integer)
IS 'Realisasi pendapatan daerah; padanan PostgreSQL untuk SP_LRPPD_DAERAH/SP_LRP_END_DAERAH SQL Server.';
