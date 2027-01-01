DROP FUNCTION IF EXISTS public.sp_induk_masuk(varchar,varchar,varchar,char,varchar,integer,varchar,varchar,varchar,bigint,bigint,bigint,char,bigint,integer,varchar);

CREATE OR REPLACE FUNCTION public.sp_induk_masuk(
    p_thn varchar,
    p_idbuat integer,
    p_bln varchar DEFAULT '0',
    p_idkabkota bigint DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_kdplat char(1) DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_jnskendid varchar DEFAULT NULL
)
RETURNS TABLE (
    obyekbadanid bigint, awalskp date, akhirskp date, tglskp date,
    jenis varchar, tgldaftar timestamp without time zone,
    kohirid varchar, usahabadan varchar, warna varchar,
    obyekbadanno varchar, lokasikend varchar, wpid bigint,
    pemilik varchar, rodakend integer, det_jenis varchar,
    vw_al_usaha text, namabadan varchar, norek text, nopoleks varchar,
    nmper varchar, tglstnk date, sdstnk timestamp without time zone,
    platid varchar, nobpkb varchar, nostnkb varchar, daftarstnk varchar,
    mesin varchar, rangka varchar, tglcetakstnk date,
    thnbuat integer, cylinder integer, nopollama varchar,
    warna2 varchar, merk varchar, tipe varchar,
    jab varchar, nm varchar, nip varchar
)
LANGUAGE plpgsql
SECURITY INVOKER
AS $function$
DECLARE
    v_lok varchar := '';
    v_jr varchar := '';
    v_po varchar := '';
    v_pkb varchar := '4.1.1.01';
    v_upt varchar := '';
    v_jb varchar := '';
    v_nm varchar := '';
    v_np varchar := '';
    v_pm varchar := '';
    v_bln integer := coalesce(nullif(trim(p_bln),''),'0')::integer;
    v_thn integer := p_thn::integer;
    v_b1 integer;
    v_b2 integer;
    v_jn varchar;
    v_r1 integer;
    v_r2 integer;
    v_h char(1) := 'H';
    v_k char(1) := 'K';
    v_m char(1) := 'M';
BEGIN
    IF p_idkecamatan IS NOT NULL THEN
        SELECT 'Kecamatan '||c.nmkecamatan INTO v_lok
        FROM public.masterkecamatan c WHERE c.idkecamatan = p_idkecamatan LIMIT 1;
    END IF;
    IF p_idkelurahan IS NOT NULL THEN
        SELECT concat_ws(' - ', nullif(v_lok,''), 'Kelurahan '||l.nmkelurahan) INTO v_lok
        FROM public.masterkelurahan l WHERE l.idkelurahan = p_idkelurahan LIMIT 1;
    END IF;
    v_lok := coalesce(v_lok, '');
    IF p_kdplat IS NOT NULL THEN
        IF p_kdplat = 'H' THEN v_k:='H'; v_m:='H';
        ELSIF p_kdplat = 'K' THEN v_h:='K'; v_m:='K';
        ELSE v_k:='M'; v_h:='M'; END IF;
    END IF;
    v_jn := coalesce(p_jnskendid, '');
    IF v_jn IN ('0','2','4') THEN v_jn := ''; END IF;
    v_r1 := CASE WHEN p_roda = 2 THEN 2 WHEN p_roda = 4 THEN 4 ELSE 2 END;
    v_r2 := CASE WHEN p_roda = 2 THEN 2 WHEN p_roda = 4 THEN 4 ELSE 4 END;
    SELECT left(coalesce(h.jasaraharja,''),8), left(coalesce(h.ditlantas,''),8),
           CASE WHEN coalesce(h.rekpkb,'') ~ '^\d+(\.\d+)+$'
                THEN left(h.rekpkb,8) ELSE '4.1.1.01' END
    INTO v_jr,v_po,v_pkb FROM public.vw_header h LIMIT 1;
    SELECT left(coalesce(u.kdupt,''),10),coalesce(p.jabatan,''),
           coalesce(p.nama,''),coalesce(p.nip,'')
    INTO v_upt,v_jb,v_nm,v_np
    FROM public.masterpegawai p
    LEFT JOIN public.masterupt u ON u.idupt=p.idupt
    WHERE p.idpegawai=p_idbuat LIMIT 1;
    IF p_idkabkota IS NOT NULL THEN
        SELECT coalesce(k.nmkabkota,'') INTO v_pm
        FROM public.masterkabkota k WHERE k.idkabkota = p_idkabkota LIMIT 1;
    END IF;
    v_pm := coalesce(v_pm, '');
    v_b1 := CASE WHEN v_bln=0 THEN 1 ELSE v_bln END;
    v_b2 := CASE WHEN v_bln=0 THEN 12 ELSE v_bln END;
    IF v_thn=extract(year FROM current_date)::integer AND v_bln=0 THEN
        v_b2:=extract(month FROM current_date)::integer;
    END IF;
    RETURN QUERY
    WITH t AS (
        SELECT h.idwp, h.jenis, h.merkid, h.tipe, h.thnbuat,
               h.cylinder, h.rangka, h.mesin, h.nobpkb,
               h.milikid, h.gunaid, h.ke, h.warna, h.platid,
               h.nostnkb, h.daftarstnk, h.tglcetakstnk,
               h.tglstnk, h.sdstnk, h.nopollama,
               h.objekbadanno, h.namabadan, h.vw_al_usaha,
               h.dateupdhist, h.lokkelid,
               CASE WHEN left(h.jenis,1) = 'D' THEN 2 ELSE 4 END AS roda,
               h.jenis || ' ' || coalesce(jk.jnskend, '') AS det_jenis,
               coalesce(mm.nmmerk,'') AS nmmerk,
               coalesce(kp.akronim,'') AS nmper
        FROM public.vw_history h
        LEFT JOIN public.jnskendaraan jk ON jk.jnskendid = h.jenis
        LEFT JOIN public.mastermerk mm ON mm.idmerk = h.merkid
        LEFT JOIN public.masterkecamatan c ON c.idkecamatan = h.idkecamatan
        LEFT JOIN public.masterkabkota kp ON kp.idkabkota = c.idkabkota
        WHERE h.jenis LIKE v_jn || '%'
          AND h.vw_kdjhist LIKE 'ms%'
          AND h.dateupdhist >= make_date(v_thn, v_b1, 1)
          AND h.dateupdhist < make_date(v_thn, v_b2, 1) + interval '1 month'
          AND (p_idkabkota IS NULL OR c.idkabkota = p_idkabkota)
          AND (p_idkecamatan IS NULL OR h.idkecamatan = p_idkecamatan)
          AND (p_idkelurahan IS NULL OR h.lokkelid = p_idkelurahan)
          AND h.platid IN (v_h, v_k, v_m)
          AND (p_idmerk IS NULL OR h.merkid = p_idmerk)
    )
    SELECT 0::bigint, NULL::date, NULL::date, NULL::date,
           t.jenis::varchar, t.dateupdhist,
           ''::varchar, ''::varchar, t.warna::varchar,
           t.objekbadanno::varchar, v_lok::varchar, t.idwp,
           v_pm::varchar, t.roda, t.det_jenis::varchar,
           t.vw_al_usaha::text, t.namabadan::varchar, ''::text,
           t.nopollama::varchar,        -- nopoleks
           t.nmper::varchar,            -- nmper
           t.tglstnk,
           t.sdstnk::timestamp without time zone,  -- ★ CAST date → timestamp
           t.platid::varchar,
           t.nobpkb::varchar, t.nostnkb::varchar, t.daftarstnk::varchar,
           t.mesin::varchar, t.rangka::varchar, t.tglcetakstnk,
           t.thnbuat, t.cylinder, t.nopollama::varchar,
           t.warna::varchar, t.nmmerk::varchar, t.tipe::varchar,
           v_jb::varchar, v_nm::varchar, v_np::varchar
    FROM t
    WHERE t.roda BETWEEN v_r1 AND v_r2;
END;
$function$;

COMMENT ON FUNCTION public.sp_induk_masuk(varchar,integer,varchar,bigint,bigint,bigint,char,bigint,integer,varchar)
IS 'Induk mutasi masuk. Filter aktif: tahun/bulan, kabupaten/kota, kecamatan, kelurahan, plat, merk, roda, dan jenis kendaraan.';
