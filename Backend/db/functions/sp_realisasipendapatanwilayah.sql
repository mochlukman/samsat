-- Laporan realisasi pendapatan per wilayah/triwulan.
-- Padanan SP_LDBH dan SP_LDBH_END SQL Server.
-- p_idtahu adalah ID pegawai penandatangan; format ber-prefix seperti S100
-- juga diterima untuk kompatibilitas dengan pemanggil laporan lain.
-- p_alamat adalah ID UPT/OwnerSKR; kosong berarti seluruh wilayah.
-- p_bln2 menentukan triwulan yang dilaporkan.

DROP FUNCTION IF EXISTS public.sp_realisasipendapatanwilayah(
    varchar,bigint,varchar,varchar,varchar,varchar,varchar,timestamp,
    char,integer,varchar,varchar,integer,integer,date,date,integer
);
DROP FUNCTION IF EXISTS public.sp_realisasipendapatanwilayah(varchar,varchar,integer,integer);

CREATE OR REPLACE FUNCTION public.sp_realisasipendapatanwilayah(
    p_idtahu varchar DEFAULT 'P',
    p_alamat varchar DEFAULT '',
    p_bln2 integer DEFAULT 1,
    p_thn integer DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::integer
)
RETURNS TABLE (
    rek varchar, nmrek varchar, ini numeric, sdseb numeric, sdini numeric,
    trg numeric, jseb bigint, jini bigint, jsdi bigint, head varchar,
    flag varchar, parent varchar, prefix varchar, jab varchar, nama varchar,
    nip varchar, pkt varchar, kota varchar, ibu varchar
)
LANGUAGE plpgsql
SECURITY INVOKER
AS $function$
DECLARE
    v_idbuat bigint;
    v_upt bigint;
    v_jab varchar := '';
    v_nama varchar := '';
    v_nip varchar := '';
    v_pkt varchar := '';
    v_kota varchar := '';
    v_ibu varchar := '';
    v_b1 integer;
    v_b2 integer;
    v_b3 integer;
BEGIN
    IF coalesce(p_idtahu, '') ~ '^\D\d+$' THEN
        v_idbuat := substring(p_idtahu FROM 2)::bigint;
    ELSIF coalesce(p_idtahu, '') ~ '^\d+$' THEN
        v_idbuat := p_idtahu::bigint;
    END IF;

    IF nullif(trim(coalesce(p_alamat, '')), '') IS NOT NULL
       AND trim(p_alamat) ~ '^\d+$' THEN
        v_upt := trim(p_alamat)::bigint;
    END IF;

    IF coalesce(p_bln2, 0) BETWEEN 1 AND 3 THEN
        v_b1 := 1; v_b2 := 2; v_b3 := 3;
    ELSIF p_bln2 BETWEEN 4 AND 6 THEN
        v_b1 := 4; v_b2 := 5; v_b3 := 6;
    ELSIF p_bln2 BETWEEN 7 AND 9 THEN
        v_b1 := 7; v_b2 := 8; v_b3 := 9;
    ELSIF p_bln2 BETWEEN 10 AND 12 THEN
        v_b1 := 10; v_b2 := 11; v_b3 := 12;
    ELSE
        RAISE EXCEPTION 'Bulan laporan tidak valid: %', p_bln2 USING ERRCODE = '22023';
    END IF;

    IF coalesce(p_thn, 0) NOT BETWEEN 1900 AND 9999 THEN
        RAISE EXCEPTION 'Tahun laporan tidak valid: %', p_thn USING ERRCODE = '22023';
    END IF;

    SELECT coalesce(mp.jabatan, ''), coalesce(mp.nama, ''), coalesce(mp.nip, ''),
           coalesce(mp.pangkat, ''), coalesce(mk.nmkabkota, ''), coalesce(mk.nmkabkota, '')
      INTO v_jab, v_nama, v_nip, v_pkt, v_kota, v_ibu
      FROM public.masterpegawai mp
      LEFT JOIN public.masterupt mu ON mu.idupt = mp.idupt
      LEFT JOIN public.masterkabkota mk ON mk.idkabkota = mu.idkabkota
     WHERE mp.idpegawai = v_idbuat
     LIMIT 1;

    -- SP_LDBH_END mengambil KOTA/IBU dari UPT laporan (@alamat1),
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

    RETURN QUERY
    WITH pra AS MATERIALIZED (
        SELECT pay.nokohir, pay.idkohir, pay.tglbayar, pay.jmlbayar,
               pay.jmlbayardenda, pay.keterangan,
               o.idjnsd AS usaha_badan, o.koderek AS rek, o.idwp AS wpid,
               j.rekeningdenda, owner_kohir.idupt AS ownerskr
          FROM public.transpembayaran pay
          JOIN public.transpenetapan pen
            ON pen.nokohir = pay.nokohir AND pen.idkohir = pay.idkohir
          JOIN public.vw_obyekbadan o ON o.objekbadanid = pen.idwpdata
          LEFT JOIN public.transdatakohir owner_kohir ON owner_kohir.idkohir = pay.idkohir
          LEFT JOIN public.masterjnspendapatan j ON j.idjnsd = o.idjnsd
         WHERE o.koderek LIKE '4.1%'
           -- Batasi sejak sumber data ke tiga bulan pada triwulan terpilih.
           -- Ini menghindari scan seluruh pembayaran satu tahun.
           AND pay.tglbayar >= make_date(p_thn, v_b1, 1)
           AND pay.tglbayar < make_date(p_thn, v_b3, 1) + interval '1 month'
           AND (v_upt IS NULL OR owner_kohir.idupt = v_upt)
           AND NOT EXISTS (
               SELECT 1
                 FROM public.transdatakohir dk
                 JOIN public.transpembayaran bad ON bad.idkohir = dk.idkohir
                WHERE dk.idkohir = pay.idkohir
                  AND dk.ntpd IS NULL
                  AND right(coalesce(bad.keterangan, ''), 8) = '00000000'
           )
    ), amounts AS (
        SELECT p.usaha_badan::integer AS idjnsd, 'P'::varchar AS jns,
               p.rek::varchar AS rek,
               sum(p.jmlbayar) FILTER (WHERE extract(month FROM p.tglbayar) = v_b1)::numeric AS sdseb,
               sum(p.jmlbayar) FILTER (WHERE extract(month FROM p.tglbayar) = v_b2)::numeric AS ini,
               sum(p.jmlbayar) FILTER (WHERE extract(month FROM p.tglbayar) = v_b3)::numeric AS sdini
          FROM pra p GROUP BY p.usaha_badan, p.rek
        UNION ALL
        SELECT p.rekeningdenda::integer, 'D'::varchar, md.kdrek::varchar,
               sum(p.jmlbayardenda) FILTER (WHERE extract(month FROM p.tglbayar) = v_b1),
               sum(p.jmlbayardenda) FILTER (WHERE extract(month FROM p.tglbayar) = v_b2),
               sum(p.jmlbayardenda) FILTER (WHERE extract(month FROM p.tglbayar) = v_b3)
          FROM pra p
          JOIN public.masterjnspendapatan md ON md.idjnsd = p.rekeningdenda::integer
         WHERE p.rekeningdenda IS NOT NULL
         GROUP BY p.rekeningdenda, md.kdrek
    ), counts AS (
        SELECT x.idjnsd, x.jns,
               count(*) FILTER (WHERE x.pay_month = v_b1)::bigint AS jseb,
               count(*) FILTER (WHERE x.pay_month = v_b2)::bigint AS jini,
               count(*) FILTER (WHERE x.pay_month = v_b3)::bigint AS jsdi
          FROM (
              SELECT DISTINCT p.usaha_badan::integer AS idjnsd, 'P'::varchar AS jns,
                     p.rek, p.wpid, extract(month FROM p.tglbayar) AS pay_month
                FROM pra p
              UNION
              SELECT DISTINCT p.rekeningdenda::integer, 'D'::varchar,
                     md.kdrek, p.wpid, extract(month FROM p.tglbayar)
                FROM pra p
                JOIN public.masterjnspendapatan md ON md.idjnsd = p.rekeningdenda::integer
               WHERE p.rekeningdenda IS NOT NULL
          ) x
         GROUP BY x.idjnsd, x.jns
    ), lines AS MATERIALIZED (
        SELECT j.kdrek::varchar AS rek, j.nmjnspendapatan::varchar AS nmrek,
               coalesce(a.ini, 0)::numeric AS ini,
               coalesce(a.sdseb, 0)::numeric AS sdseb,
               coalesce(a.sdini, 0)::numeric AS sdini,
               coalesce(t.targetnilai, 0)::numeric AS trg,
               coalesce(c.jseb, 0)::bigint AS jseb,
               coalesce(c.jini, 0)::bigint AS jini,
               coalesce(c.jsdi, 0)::bigint AS jsdi,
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
               WHERE tj.kdrek = j.kdrek AND t.tahun = p_thn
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
               0::numeric, 0::bigint, 0::bigint, 0::bigint, 'H'::varchar,
               left(r.kdrek, 5)::varchar,
               CASE WHEN r.idparent IS NULL THEN '' ELSE coalesce(pr.kdrek, '') END::varchar,
               '45'::varchar
          FROM public.masterrekd r
          LEFT JOIN public.masterrekd pr ON pr.idrekd = r.idparent
         WHERE r.status = '1' AND r.kdrek LIKE '4.1%'
           AND NOT EXISTS (SELECT 1 FROM lines l WHERE l.rek = r.kdrek)
    ), oke AS MATERIALIZED (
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
                    ELSE l.jini END AS r_jini,
               CASE WHEN l.head = 'D' THEN l.jsdi
                    WHEN l.head = 'H' THEN coalesce((SELECT sum(x.jsdi) FROM all_lines x WHERE x.head='D' AND x.rek LIKE l.rek || '%'), l.jsdi)
                    ELSE l.jsdi END AS r_jsdi
          FROM all_lines l
    ), output_rows AS (
        SELECT k.rek,k.nmrek,k.r_ini,k.r_sdseb,k.r_sdini,k.r_trg,
               k.r_jseb::bigint,k.r_jini::bigint,k.r_jsdi::bigint,
               k.head,k.flag,k.parent,''::varchar AS prefix FROM oke k
        UNION ALL
        SELECT 'X','JUMLAH TOTAL',sum(k.r_ini),sum(k.r_sdseb),sum(k.r_sdini),sum(k.r_trg),
               sum(k.r_jseb)::bigint,sum(k.r_jini)::bigint,sum(k.r_jsdi)::bigint,
               'D','4.X.X','','' FROM oke k
        UNION ALL
        SELECT '4.1.4.X','JUMLAH',sum(k.r_ini),sum(k.r_sdseb),sum(k.r_sdini),sum(k.r_trg),
               sum(k.r_jseb)::bigint,sum(k.r_jini)::bigint,sum(k.r_jsdi)::bigint,
               'D','4.1.4','','' FROM oke k WHERE left(k.rek,5)='4.1.4'
    )
    SELECT o.rek,o.nmrek,o.r_ini,o.r_sdseb,o.r_sdini,o.r_trg,o.r_jseb,o.r_jini,o.r_jsdi,
           o.head,o.flag,o.parent,o.prefix,v_jab,v_nama,v_nip,v_pkt,v_kota,v_ibu
      FROM output_rows o
     ORDER BY CASE WHEN o.rek='X' THEN 2 WHEN o.rek='4.1.4.X' THEN 1 ELSE 0 END, o.rek;
END;
$function$;

COMMENT ON FUNCTION public.sp_realisasipendapatanwilayah(varchar,varchar,integer,integer)
IS 'Realisasi pendapatan wilayah/triwulan; padanan PostgreSQL untuk SP_LDBH/SP_LDBH_END SQL Server.';
