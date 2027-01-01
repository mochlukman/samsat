CREATE OR REPLACE FUNCTION public.sp_rekap_baru_sub(
    p_ops character varying,
    p_idpegawai integer,
    p_upt character varying,
    p_th integer
)
RETURNS TABLE(
    jn numeric,
    jr numeric,
    rek character varying,
    jns character varying,
    thn integer
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_start timestamp without time zone := make_date(p_th, 1, 1)::timestamp;
    v_end timestamp without time zone := make_date(p_th + 1, 1, 1)::timestamp;
    v_upt bigint;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    SELECT b.idupt
    INTO v_upt
    FROM public.vw_bend b
    WHERE b.idpegawai = p_idpegawai
    LIMIT 1;

    DROP TABLE IF EXISTS temp_rbaru_up, temp_rbaru_pd, temp_rbaru_pay,
        temp_rbaru_omzet, temp_rbaru_ppa, temp_rbaru_pda, temp_rbaru_pa,
        temp_rbaru_da, temp_rbaru_ge, temp_rbaru_k1, temp_rbaru_k2,
        temp_rbaru_k3, temp_rbaru_k0, temp_rbaru_kn, temp_rbaru_k4,
        temp_rbaru_k5;

    CREATE TEMP TABLE temp_rbaru_pd ON COMMIT DROP AS
    SELECT d.*
    FROM public.transpendataandet d
    JOIN public.transpendataan p ON p.idpendataan = d.idpendataan
    WHERE d.nokohir IN (
        SELECT s.nokohir
        FROM public.transpembayaran s
        WHERE s.tglbayar >= v_start
          AND s.tglbayar < v_end
    )
      AND p.spt IN (
          SELECT p2.spt
          FROM public.transpendataan p2
          WHERE p2.kdflow = '11'
      );

    CREATE INDEX ON temp_rbaru_pd (nokohir);

    CREATE TEMP TABLE temp_rbaru_up (idupt bigint) ON COMMIT DROP;
    INSERT INTO temp_rbaru_up
    SELECT DISTINCT b.idupt
    FROM public.vw_bend b;

    IF coalesce(p_upt, '') = '' THEN
        DELETE FROM temp_rbaru_up
        WHERE idupt <> v_upt;
    END IF;

    CREATE INDEX ON temp_rbaru_up (idupt);
    ANALYZE temp_rbaru_up;

    CREATE TEMP TABLE temp_rbaru_pay ON COMMIT DROP AS
    SELECT s.*
    FROM public.transpembayaran s
    WHERE s.tglbayar >= v_start
      AND s.tglbayar < v_end;

    CREATE INDEX ON temp_rbaru_pay (nokohir);
    CREATE INDEX ON temp_rbaru_pay (idkohir);
    CREATE INDEX ON temp_rbaru_pay (nokohir, idkohir);
    ANALYZE temp_rbaru_pay;

    CREATE TEMP TABLE temp_rbaru_omzet ON COMMIT DROP AS
    SELECT
        o.nokohir,
        o.idkohir,
        o.koderek,
        o.idjnsd,
        o.obn,
        o.kdflow,
        o.ownerskr,
        o.vwopsprov,
        o.vwopskota,
        o.vwdendaopsprov,
        o.vwdendaopskota
    FROM public.vw_penetapanomzet o
    JOIN (SELECT DISTINCT nokohir, idkohir FROM temp_rbaru_pay) p
      ON p.nokohir = o.nokohir
     AND p.idkohir = o.idkohir
    JOIN temp_rbaru_up u ON u.idupt = o.ownerskr;

    CREATE INDEX ON temp_rbaru_omzet (nokohir);
    CREATE INDEX ON temp_rbaru_omzet (idkohir);
    CREATE INDEX ON temp_rbaru_omzet (nokohir, idkohir);
    CREATE INDEX ON temp_rbaru_omzet (koderek);
    CREATE INDEX ON temp_rbaru_omzet (idjnsd);
    CREATE INDEX ON temp_rbaru_omzet (ownerskr);
    ANALYZE temp_rbaru_omzet;

    IF coalesce(p_upt, '') = '' THEN
        DELETE FROM temp_rbaru_pd d
        WHERE NOT EXISTS (
            SELECT 1
            FROM temp_rbaru_omzet o
            WHERE o.nokohir = d.nokohir
        );
    END IF;

    ANALYZE temp_rbaru_pd;

    CREATE TEMP TABLE temp_rbaru_ppa ON COMMIT DROP AS
    SELECT
        (
            CASE
                WHEN p_ops = 'S' THEN sum(s.jmlbayar)
                WHEN p_ops = 'K' THEN sum(o.vwopskota)
                WHEN coalesce(sum(o.vwopsprov), 0) + coalesce(sum(o.vwopskota), 0) = 0 THEN sum(s.jmlbayar)
                ELSE sum(o.vwopsprov)
            END
        )::numeric AS jmlbayar,
        o.kdflow::varchar AS kdflow,
        s.idkohir,
        s.nokohir,
        s.tglbayar,
        s.idbend
    FROM temp_rbaru_pay s
    LEFT JOIN temp_rbaru_omzet o ON o.nokohir = s.nokohir AND o.idkohir = s.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.kdrek = o.koderek
    LEFT JOIN temp_rbaru_pd d ON d.nokohir = s.nokohir
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND j.stberharga = 'S'
      AND d.nokohir IS NOT NULL
    GROUP BY o.kdflow, s.idkohir, s.nokohir, s.tglbayar, s.idbend;

    CREATE INDEX ON temp_rbaru_ppa (nokohir);
    CREATE INDEX ON temp_rbaru_ppa (idkohir);
    ANALYZE temp_rbaru_ppa;

    DELETE FROM temp_rbaru_pd d
    WHERE d.nokohir IN (
        SELECT p.nokohir
        FROM temp_rbaru_ppa p
        LEFT JOIN public.transdatakohir n ON p.idkohir = n.idkohir
        LEFT JOIN temp_rbaru_pay s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND s.nokohir IN (SELECT nokohir FROM temp_rbaru_pd)
          AND right(coalesce(s.keterangan, ''), 8) = '00000000'
    );

    DELETE FROM temp_rbaru_ppa p
    WHERE p.nokohir IN (
        SELECT x.nokohir
        FROM temp_rbaru_ppa x
        LEFT JOIN public.transdatakohir n ON x.idkohir = n.idkohir
        LEFT JOIN temp_rbaru_pay s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND s.nokohir IN (SELECT nokohir FROM temp_rbaru_pd)
          AND right(coalesce(s.keterangan, ''), 8) = '00000000'
    );

    ANALYZE temp_rbaru_pd;
    ANALYZE temp_rbaru_ppa;

    CREATE TEMP TABLE temp_rbaru_pa ON COMMIT DROP AS
    SELECT
        j.kdrek::varchar AS rek,
        j.nmjnspendapatan::varchar AS jp,
        sum(s.jmlbayar)::numeric AS ini,
        o.obn::varchar AS obn,
        to_char(s.tglbayar, 'YYYYMM')::varchar AS bl,
        s.kdflow::varchar AS kdflow
    FROM temp_rbaru_ppa s
    LEFT JOIN temp_rbaru_omzet o ON s.nokohir = o.nokohir AND s.idkohir = o.idkohir
    LEFT JOIN public.masterjnspendapatan j ON j.kdrek = o.koderek
    LEFT JOIN temp_rbaru_pd d ON d.nokohir = s.nokohir
    WHERE j.kdrek NOT LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.9%'
      AND d.nokohir IS NOT NULL
      AND j.stberharga = 'S'
    GROUP BY o.obn, j.kdrek, s.tglbayar, j.nmjnspendapatan, s.kdflow;

    CREATE TEMP TABLE temp_rbaru_pda ON COMMIT DROP AS
    SELECT
        (
            CASE
                WHEN p_ops = 'S' THEN sum(s.jmlbayardenda)
                WHEN p_ops = 'K' THEN sum(o.vwdendaopskota)
                WHEN coalesce(sum(o.vwdendaopsprov), 0) + coalesce(sum(o.vwdendaopskota), 0) = 0 THEN sum(s.jmlbayardenda)
                ELSE sum(o.vwdendaopsprov)
            END
        )::numeric AS jmlbayardenda,
        s.idkohir,
        s.nokohir,
        s.tglbayar,
        s.idbend,
        o.kdflow::varchar AS kdflow
    FROM temp_rbaru_pay s
    LEFT JOIN temp_rbaru_omzet o ON s.nokohir = o.nokohir AND s.idkohir = o.idkohir
    LEFT JOIN public.masterjnspendapatan j ON o.idjnsd = j.idjnsd
    LEFT JOIN public.masterjnspendapatan m ON j.rekeningdenda = m.idjnsd::varchar
    LEFT JOIN temp_rbaru_pd d ON d.nokohir = s.nokohir
    WHERE m.kdrek NOT LIKE '4.1.4.07.9%'
      AND m.kdrek LIKE '4.1.4%'
      AND m.idjnsd IS NOT NULL
      AND s.jmlbayardenda IS NOT NULL
      AND s.jmlbayardenda > 0
      AND d.nokohir IS NOT NULL
    GROUP BY s.idkohir, s.nokohir, s.tglbayar, s.idbend, o.kdflow;

    CREATE INDEX ON temp_rbaru_pda (nokohir);
    CREATE INDEX ON temp_rbaru_pda (idkohir);
    ANALYZE temp_rbaru_pda;

    DELETE FROM temp_rbaru_pda p
    WHERE p.nokohir IN (
        SELECT x.nokohir
        FROM temp_rbaru_pda x
        LEFT JOIN public.transdatakohir n ON x.idkohir = n.idkohir
        LEFT JOIN temp_rbaru_pay s ON n.idkohir = s.idkohir
        WHERE n.ntpd IS NULL
          AND s.nokohir IN (SELECT nokohir FROM temp_rbaru_pd)
          AND right(coalesce(s.keterangan, ''), 8) = '00000000'
    );

    CREATE TEMP TABLE temp_rbaru_da ON COMMIT DROP AS
    SELECT
        m.kdrek::varchar AS rek,
        m.nmjnspendapatan::varchar AS jp,
        sum(s.jmlbayardenda)::numeric AS ini,
        o.obn::varchar AS obn,
        to_char(s.tglbayar, 'YYYYMM')::varchar AS bl,
        s.kdflow::varchar AS kdflow
    FROM temp_rbaru_pda s
    LEFT JOIN temp_rbaru_omzet o ON s.nokohir = o.nokohir AND s.idkohir = o.idkohir
    LEFT JOIN public.masterjnspendapatan m ON o.idjnsd = m.idjnsd
    LEFT JOIN public.masterjnspendapatan j ON m.rekeningdenda = j.idjnsd::varchar
    LEFT JOIN temp_rbaru_pd d ON d.nokohir = s.nokohir
    WHERE j.kdrek LIKE '4.1.4%'
      AND j.kdrek NOT LIKE '4.1.4.07.9%'
      AND j.idjnsd IS NOT NULL
      AND s.jmlbayardenda IS NOT NULL
      AND s.jmlbayardenda > 0
      AND d.nokohir IS NOT NULL
    GROUP BY m.kdrek, o.obn, s.tglbayar, m.nmjnspendapatan, s.kdflow;

    IF p_ops <> 'S' THEN
        DELETE FROM temp_rbaru_pa WHERE ini = 0;
        DELETE FROM temp_rbaru_da WHERE ini = 0;
    END IF;

    CREATE TEMP TABLE temp_rbaru_ge ON COMMIT DROP AS
    SELECT p.rek, 'P'::varchar AS jns, sum(p.ini)::numeric AS ini, p.obn, p.bl, p.kdflow, p.jp
    FROM temp_rbaru_pa p
    GROUP BY p.rek, p.obn, p.bl, p.kdflow, p.jp
    UNION
    SELECT d.rek, 'D'::varchar AS jns, sum(d.ini)::numeric AS ini, d.obn, d.bl, d.kdflow, d.jp
    FROM temp_rbaru_da d
    GROUP BY d.rek, d.obn, d.bl, d.kdflow, d.jp;

    CREATE TEMP TABLE temp_rbaru_k1 ON COMMIT DROP AS
    SELECT DISTINCT g.rek, g.obn, right(g.bl, 2) AS bl, g.jp
    FROM temp_rbaru_ge g;

    CREATE TEMP TABLE temp_rbaru_k2 ON COMMIT DROP AS
    SELECT k.rek, k.obn, k.bl, replace(k.jp, 'PKB ', '')::varchar AS jns
    FROM temp_rbaru_k1 k;

    CREATE TEMP TABLE temp_rbaru_k3 ON COMMIT DROP AS
    SELECT k.rek, k.bl, k.jns, count(k.obn)::numeric AS jml
    FROM temp_rbaru_k2 k
    GROUP BY k.rek, k.bl, k.jns;

    CREATE TEMP TABLE temp_rbaru_k0 ON COMMIT DROP AS
    SELECT g.rek, right(g.bl, 2) AS bl, replace(replace(g.jp, 'PKB ', ''), 'BBN-KB ', '')::varchar AS jns, g.ini
    FROM temp_rbaru_ge g;

    CREATE TEMP TABLE temp_rbaru_kn ON COMMIT DROP AS
    SELECT k.rek, k.bl, k.jns, sum(k.ini)::numeric AS rp
    FROM temp_rbaru_k0 k
    GROUP BY k.rek, k.bl, k.jns;

    CREATE TEMP TABLE temp_rbaru_k4 ON COMMIT DROP AS
    SELECT DISTINCT
        mj."KodeRekening"::varchar AS rek,
        replace(replace(mj.namajenispendapatan, 'PKB ', ''), 'BBN-KB ', '')::varchar AS jns
    FROM public.msjenispendapatan mj
    WHERE coalesce(mj."ParentID", '') <> ''
      AND mj.flagbendaberharga = 'N'
      AND mj."KodeRekening" LIKE '4.1.1.01%';

    CREATE TEMP TABLE temp_rbaru_k5 ON COMMIT DROP AS
    SELECT
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '01'), 0)::numeric AS n01,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '02'), 0)::numeric AS n02,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '03'), 0)::numeric AS n03,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '04'), 0)::numeric AS n04,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '05'), 0)::numeric AS n05,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '06'), 0)::numeric AS n06,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '07'), 0)::numeric AS n07,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '08'), 0)::numeric AS n08,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '09'), 0)::numeric AS n09,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '10'), 0)::numeric AS n10,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '11'), 0)::numeric AS n11,
        coalesce(sum(k.jml) FILTER (WHERE k.bl = '12'), 0)::numeric AS n12,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '01'), 0)::numeric AS r01,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '02'), 0)::numeric AS r02,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '03'), 0)::numeric AS r03,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '04'), 0)::numeric AS r04,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '05'), 0)::numeric AS r05,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '06'), 0)::numeric AS r06,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '07'), 0)::numeric AS r07,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '08'), 0)::numeric AS r08,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '09'), 0)::numeric AS r09,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '10'), 0)::numeric AS r10,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '11'), 0)::numeric AS r11,
        coalesce(sum(n.rp) FILTER (WHERE n.bl = '12'), 0)::numeric AS r12,
        j.rek,
        j.jns
    FROM temp_rbaru_k4 j
    LEFT JOIN temp_rbaru_k3 k ON k.rek = j.rek AND k.jns = j.jns
    LEFT JOIN temp_rbaru_kn n ON n.jns = j.jns AND n.bl = k.bl
    GROUP BY j.rek, j.jns;

    RETURN QUERY
    SELECT
        (n01+n02+n03+n04+n05+n06+n07+n08+n09+n10+n11+n12)::numeric AS jn,
        (r01+r02+r03+r04+r05+r06+r07+r08+r09+r10+r11+r12)::numeric AS jr,
        k.rek::varchar,
        k.jns::varchar,
        p_th::integer AS thn
    FROM temp_rbaru_k5 k
    WHERE k.rek NOT LIKE '4.1.1.01.13%'
    UNION
    SELECT
        0::numeric,
        0::numeric,
        replace(k.katid::varchar, 'D', 'E')::varchar AS rek,
        (replace(k.katid::varchar, 'D', 'E') || ' ' || k.kendaraan)::varchar AS jns,
        p_th::integer
    FROM (
        SELECT *
        FROM public.jnskatkendaraan
        ORDER BY katid
        LIMIT 4
    ) k;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sp_rekap_baru(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan character varying,
    p_pemda character varying,
    p_alamat1 character varying,
    p_telp character varying,
    p_kota character varying,
    p_harini timestamp without time zone,
    p_cek character
)
RETURNS TABLE(
    jnini numeric,
    jrini numeric,
    jnlalu numeric,
    jrlalu numeric,
    ttd character varying,
    jtahu character varying,
    nmtahu character varying,
    nptahu character varying,
    ptahu character varying,
    jbend character varying,
    nmbend character varying,
    npbend character varying,
    pbend character varying,
    jk character varying,
    rek character varying,
    jns character varying
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_ops character varying := left(coalesce(p_idtahu, ''), 1);
    v_idtahu character varying := replace(replace(replace(coalesce(p_idtahu, ''), 'S', ''), 'P', ''), 'K', '');
    v_ini integer := extract(year FROM p_harini)::integer;
    v_yl integer := extract(year FROM p_harini)::integer - 1;
    v_jth character varying(50) := '';
    v_nmth character varying(50) := '';
    v_npth character varying(50) := '';
    v_pth character varying(50) := '';
    v_jbn character varying(50) := '';
    v_nmbn character varying(50) := '';
    v_npbn character varying(50) := '';
    v_pbn character varying(50) := '';
    v_ttd character varying(20) := '';
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    SELECT coalesce(k.ibukota, p_kota, '')
    INTO v_ttd
    FROM public.masterpegawai p
    LEFT JOIN public.masterupt u ON u.idupt = p.idupt
    LEFT JOIN public.masterkabkota k ON k.idkabkota = (
        CASE
            WHEN right(trim(trailing '.' FROM u.kdupt), 2)::integer >= 71
                THEN right(trim(trailing '.' FROM u.kdupt), 2)::integer - 62
            ELSE right(trim(trailing '.' FROM u.kdupt), 2)::integer
        END
    )
    WHERE p.idpegawai = p_idpegawai
    LIMIT 1;

    IF v_idtahu ~ '^[0-9]+$' THEN
        SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, ''), coalesce(p.pangkat, '')
        INTO v_jth, v_nmth, v_npth, v_pth
        FROM public.masterpegawai p
        WHERE p.idpegawai = v_idtahu::integer;
    END IF;

    SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, ''), coalesce(p.pangkat, '')
    INTO v_jbn, v_nmbn, v_npbn, v_pbn
    FROM public.masterpegawai p
    WHERE p.idpegawai = p_idpegawai;

    DROP TABLE IF EXISTS temp_rekap_baru_b;

    CREATE TEMP TABLE temp_rekap_baru_b ON COMMIT DROP AS
    SELECT *
    FROM public.sp_rekap_baru_sub(v_ops, p_idpegawai, p_alamat1, v_ini)
    UNION ALL
    SELECT *
    FROM public.sp_rekap_baru_sub(v_ops, p_idpegawai, p_alamat1, v_yl);

    RETURN QUERY
    SELECT q.jnini, q.jrini, q.jnlalu, q.jrlalu, q.ttd, q.jtahu, q.nmtahu,
        q.nptahu, q.ptahu, q.jbend, q.nmbend, q.npbend, q.pbend, q.jk, q.rek, q.jns
    FROM (
        SELECT DISTINCT
            coalesce((SELECT i.jn FROM temp_rekap_baru_b i WHERE i.rek = b.rek AND i.thn = v_ini LIMIT 1), 0)::numeric AS jnini,
            coalesce((SELECT i.jr FROM temp_rekap_baru_b i WHERE i.rek = b.rek AND i.thn = v_ini LIMIT 1), 0)::numeric AS jrini,
            coalesce((SELECT i.jn FROM temp_rekap_baru_b i WHERE i.rek = b.rek AND i.thn = v_yl LIMIT 1), 0)::numeric AS jnlalu,
            coalesce((SELECT i.jr FROM temp_rekap_baru_b i WHERE i.rek = b.rek AND i.thn = v_yl LIMIT 1), 0)::numeric AS jrlalu,
            v_ttd::varchar AS ttd,
            v_jth::varchar AS jtahu,
            v_nmth::varchar AS nmtahu,
            v_npth::varchar AS nptahu,
            v_pth::varchar AS ptahu,
            v_jbn::varchar AS jbend,
            v_nmbn::varchar AS nmbend,
            v_npbn::varchar AS npbend,
            v_pbn::varchar AS pbend,
            left(b.jns, 1)::varchar AS jk,
            (CASE WHEN length(b.rek) = 1 THEN b.rek ELSE left(b.jns, 1) || b.rek END)::varchar AS rek,
            b.jns::varchar AS jns
        FROM temp_rekap_baru_b b
    ) q
    ORDER BY q.jk, q.rek;
END;
$function$;
