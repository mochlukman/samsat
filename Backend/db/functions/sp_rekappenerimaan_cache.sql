DO $$
BEGIN
    IF to_regprocedure('public.sp_rekappenerimaan_raw(character varying, integer, character varying, character varying, character varying, character varying, character varying, timestamp without time zone, character)') IS NULL THEN
        ALTER FUNCTION public.sp_rekappenerimaan(
            character varying,
            integer,
            character varying,
            character varying,
            character varying,
            character varying,
            character varying,
            timestamp without time zone,
            character
        ) RENAME TO sp_rekappenerimaan_raw;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.report_rekappenerimaan_result_cache AS
SELECT
    ''::character varying AS cache_idtahu,
    0::integer AS cache_idpegawai,
    ''::character varying AS cache_badan,
    ''::character varying AS cache_pemda,
    ''::character varying AS cache_alamat,
    ''::character varying AS cache_telepon,
    ''::character varying AS cache_kota,
    now()::timestamp without time zone AS cache_harini,
    ''::character AS cache_cek,
    now()::timestamp with time zone AS created_at,
    r.*
FROM public.sp_rekappenerimaan_raw(
    ''::character varying,
    0::integer,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    ''::character varying,
    now()::timestamp without time zone,
    ''::character
) r
WITH NO DATA;

CREATE INDEX IF NOT EXISTS idx_report_rekappenerimaan_result_cache_lookup
ON public.report_rekappenerimaan_result_cache (
    cache_idtahu,
    cache_idpegawai,
    cache_alamat,
    cache_harini,
    cache_cek
);

CREATE OR REPLACE FUNCTION public.sp_rekappenerimaan(
    p_idtahu character varying,
    p_idpegawai integer,
    p_badan character varying,
    p_pemda character varying,
    p_alamat character varying,
    p_telepon character varying,
    p_kota character varying,
    p_harini timestamp without time zone,
    p_cek character
)
RETURNS TABLE(
    urut integer,
    rek character varying,
    jns character varying,
    ini numeric,
    notice character varying,
    skp character varying,
    jp character varying,
    jph character varying,
    namabadan character varying,
    vwau character varying,
    obn character varying,
    vwplat character varying,
    p11 numeric,
    p211 numeric,
    p212 numeric,
    p31 numeric,
    p41 numeric,
    d12 numeric,
    d221 numeric,
    d222 numeric,
    d32 numeric,
    d42 numeric,
    denda numeric,
    jtahu character varying,
    nmtahu character varying,
    nptahu character varying,
    ptahu character varying,
    jbend character varying,
    nmbend character varying,
    npbend character varying,
    pbend character varying,
    pyl numeric,
    dyl numeric,
    upl numeric,
    udl numeric,
    tyl timestamp without time zone,
    jrl numeric,
    jiw numeric,
    jk integer,
    ji integer,
    jl integer,
    js integer,
    jn integer,
    jb integer,
    jt integer,
    fpp integer,
    fpd integer,
    fb1p integer,
    fb1d integer,
    fb2p integer,
    fb2d integer,
    fsp integer,
    fsd integer,
    iw numeric,
    fiw integer,
    fnp integer,
    fnd integer,
    luar numeric,
    reg numeric,
    fini integer,
    fluar integer,
    freg integer,
    nk character varying
)
LANGUAGE plpgsql
AS $function$
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);
    PERFORM pg_advisory_xact_lock(hashtextextended(concat_ws('|',
        coalesce(p_idtahu, ''),
        coalesce(p_idpegawai::text, ''),
        coalesce(p_badan, ''),
        coalesce(p_pemda, ''),
        coalesce(p_alamat, ''),
        coalesce(p_telepon, ''),
        coalesce(p_kota, ''),
        coalesce(p_harini::text, ''),
        coalesce(p_cek::text, '')
    ), 0));

    IF EXISTS (
        SELECT 1
        FROM public.report_rekappenerimaan_result_cache c
        WHERE c.cache_idtahu = coalesce(p_idtahu, '')
          AND c.cache_idpegawai = p_idpegawai
          AND c.cache_badan = coalesce(p_badan, '')
          AND c.cache_pemda = coalesce(p_pemda, '')
          AND c.cache_alamat = coalesce(p_alamat, '')
          AND c.cache_telepon = coalesce(p_telepon, '')
          AND c.cache_kota = coalesce(p_kota, '')
          AND c.cache_harini = p_harini
          AND c.cache_cek = coalesce(p_cek, '')
    ) THEN
        RETURN QUERY
        SELECT
            c.urut,
            c.rek,
            c.jns,
            c.ini,
            c.notice,
            c.skp,
            c.jp,
            c.jph,
            c.namabadan,
            c.vwau,
            c.obn,
            c.vwplat,
            c.p11,
            c.p211,
            c.p212,
            c.p31,
            c.p41,
            c.d12,
            c.d221,
            c.d222,
            c.d32,
            c.d42,
            c.denda,
            c.jtahu,
            c.nmtahu,
            c.nptahu,
            c.ptahu,
            c.jbend,
            c.nmbend,
            c.npbend,
            c.pbend,
            c.pyl,
            c.dyl,
            c.upl,
            c.udl,
            c.tyl,
            c.jrl,
            c.jiw,
            c.jk,
            c.ji,
            c.jl,
            c.js,
            c.jn,
            c.jb,
            c.jt,
            c.fpp,
            c.fpd,
            c.fb1p,
            c.fb1d,
            c.fb2p,
            c.fb2d,
            c.fsp,
            c.fsd,
            c.iw,
            c.fiw,
            c.fnp,
            c.fnd,
            c.luar,
            c.reg,
            c.fini,
            c.fluar,
            c.freg,
            c.nk
        FROM public.report_rekappenerimaan_result_cache c
        WHERE c.cache_idtahu = coalesce(p_idtahu, '')
          AND c.cache_idpegawai = p_idpegawai
          AND c.cache_badan = coalesce(p_badan, '')
          AND c.cache_pemda = coalesce(p_pemda, '')
          AND c.cache_alamat = coalesce(p_alamat, '')
          AND c.cache_telepon = coalesce(p_telepon, '')
          AND c.cache_kota = coalesce(p_kota, '')
          AND c.cache_harini = p_harini
          AND c.cache_cek = coalesce(p_cek, '')
        ORDER BY c.jph, c.obn, c.skp;
        RETURN;
    END IF;

    INSERT INTO public.report_rekappenerimaan_result_cache (
        cache_idtahu,
        cache_idpegawai,
        cache_badan,
        cache_pemda,
        cache_alamat,
        cache_telepon,
        cache_kota,
        cache_harini,
        cache_cek,
        urut,
        rek,
        jns,
        ini,
        notice,
        skp,
        jp,
        jph,
        namabadan,
        vwau,
        obn,
        vwplat,
        p11,
        p211,
        p212,
        p31,
        p41,
        d12,
        d221,
        d222,
        d32,
        d42,
        denda,
        jtahu,
        nmtahu,
        nptahu,
        ptahu,
        jbend,
        nmbend,
        npbend,
        pbend,
        pyl,
        dyl,
        upl,
        udl,
        tyl,
        jrl,
        jiw,
        jk,
        ji,
        jl,
        js,
        jn,
        jb,
        jt,
        fpp,
        fpd,
        fb1p,
        fb1d,
        fb2p,
        fb2d,
        fsp,
        fsd,
        iw,
        fiw,
        fnp,
        fnd,
        luar,
        reg,
        fini,
        fluar,
        freg,
        nk
    )
    SELECT
        coalesce(p_idtahu, ''),
        p_idpegawai,
        coalesce(p_badan, ''),
        coalesce(p_pemda, ''),
        coalesce(p_alamat, ''),
        coalesce(p_telepon, ''),
        coalesce(p_kota, ''),
        p_harini,
        coalesce(p_cek, ''),
        r.*
    FROM public.sp_rekappenerimaan_raw(
        p_idtahu,
        p_idpegawai,
        p_badan,
        p_pemda,
        p_alamat,
        p_telepon,
        p_kota,
        p_harini,
        p_cek
    ) r;

    RETURN QUERY
    SELECT
        c.urut,
        c.rek,
        c.jns,
        c.ini,
        c.notice,
        c.skp,
        c.jp,
        c.jph,
        c.namabadan,
        c.vwau,
        c.obn,
        c.vwplat,
        c.p11,
        c.p211,
        c.p212,
        c.p31,
        c.p41,
        c.d12,
        c.d221,
        c.d222,
        c.d32,
        c.d42,
        c.denda,
        c.jtahu,
        c.nmtahu,
        c.nptahu,
        c.ptahu,
        c.jbend,
        c.nmbend,
        c.npbend,
        c.pbend,
        c.pyl,
        c.dyl,
        c.upl,
        c.udl,
        c.tyl,
        c.jrl,
        c.jiw,
        c.jk,
        c.ji,
        c.jl,
        c.js,
        c.jn,
        c.jb,
        c.jt,
        c.fpp,
        c.fpd,
        c.fb1p,
        c.fb1d,
        c.fb2p,
        c.fb2d,
        c.fsp,
        c.fsd,
        c.iw,
        c.fiw,
        c.fnp,
        c.fnd,
        c.luar,
        c.reg,
        c.fini,
        c.fluar,
        c.freg,
        c.nk
    FROM public.report_rekappenerimaan_result_cache c
    WHERE c.cache_idtahu = coalesce(p_idtahu, '')
      AND c.cache_idpegawai = p_idpegawai
      AND c.cache_badan = coalesce(p_badan, '')
      AND c.cache_pemda = coalesce(p_pemda, '')
      AND c.cache_alamat = coalesce(p_alamat, '')
      AND c.cache_telepon = coalesce(p_telepon, '')
      AND c.cache_kota = coalesce(p_kota, '')
      AND c.cache_harini = p_harini
      AND c.cache_cek = coalesce(p_cek, '')
    ORDER BY c.jph, c.obn, c.skp;
END;
$function$;
