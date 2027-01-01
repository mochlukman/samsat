-- Rekap semua tunggakan.
-- SP_JNS_PAJAK(@tgl='2') -> SP_JNS_PAJAK_TGK -> SP_JNS_PAJAK_DI(@tgl='2').
-- PostgreSQL padanan: masterwp/vw_obyekbadan/transpenagihan.

DROP FUNCTION IF EXISTS public.sp_induk_semuatunggakan(integer,bigint,bigint,bigint,char,bigint,integer,varchar,integer,integer);

CREATE OR REPLACE FUNCTION public.sp_induk_semuatunggakan(
    p_idbuat integer,
    p_idkabkota bigint DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_kdplat char(1) DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_jnskendid varchar DEFAULT NULL,
    p_bln integer DEFAULT 0,
    p_thn integer DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::integer
)
RETURNS TABLE (
    kotapropid bigint, kota varchar,
    j14 bigint, n14 numeric, t14 integer, j13 bigint, n13 numeric, t13 integer,
    j12 bigint, n12 numeric, t12 integer, j11 bigint, n11 numeric, t11 integer,
    j10 bigint, n10 numeric, t10 integer, j09 bigint, n09 numeric, t09 integer,
    j08 bigint, n08 numeric, t08 integer, j07 bigint, n07 numeric, t07 integer,
    j06 bigint, n06 numeric, t06 integer, j05 bigint, n05 numeric, t05 integer,
    j04 bigint, n04 numeric, t04 integer, j03 bigint, n03 numeric, t03 integer,
    j02 bigint, n02 numeric, t02 integer, j01 bigint, n01 numeric, t01 integer,
    j00 bigint, n00 numeric, t00 integer,
    jab varchar, nm varchar, nip varchar, jns varchar
)
LANGUAGE plpgsql STABLE SECURITY INVOKER
AS $function$
DECLARE
    v_b2 integer;
    v_cutoff date;
    v_jab varchar := '';
    v_nm varchar := '';
    v_nip varchar := '';
    v_jns varchar := '';
    v_roda integer[];
    v_rek varchar := '4.1.1.01';
    v_tahun integer := extract(year FROM current_date)::integer;
BEGIN
    IF p_bln NOT BETWEEN 0 AND 12 OR p_thn < 1900 OR p_thn > 9999 THEN
        RAISE EXCEPTION 'Periode laporan tidak valid: bulan %, tahun %', p_bln, p_thn
            USING ERRCODE = '22023';
    END IF;

    SELECT coalesce(p.jabatan, ''), coalesce(p.nama, ''), coalesce(p.nip, '')
    INTO v_jab, v_nm, v_nip
    FROM public.masterpegawai p
    WHERE p.idpegawai = p_idbuat LIMIT 1;

    SELECT left(h.rekpkb, 8) INTO v_rek
    FROM public.vw_header h
    WHERE coalesce(h.rekpkb, '') ~ '^\d+(\.\d+)+$' LIMIT 1;
    v_rek := coalesce(v_rek, '4.1.1.01');

    v_b2 := CASE WHEN p_bln = 0 THEN 12 ELSE p_bln END;
    IF p_bln = 0 AND p_thn = v_tahun THEN
        v_b2 := extract(month FROM current_date)::integer;
    END IF;
    v_cutoff := (make_date(p_thn, v_b2, 1) + interval '1 month - 1 day')::date;
    v_roda := CASE WHEN p_roda = 2 THEN ARRAY[2, 3]
                   WHEN p_roda = 4 THEN ARRAY[4]
                   ELSE ARRAY[2, 3, 4] END;

    v_jns := CASE
        WHEN p_kdplat IS NOT NULL AND p_roda IS NOT NULL THEN
            'Kendaraan ' || CASE WHEN p_roda = 4 THEN 'Roda 4' ELSE 'Roda 2 dan 3' END ||
            ' - ' || CASE p_kdplat WHEN 'H' THEN 'Pribadi' WHEN 'K' THEN 'Umum'
                                    WHEN 'M' THEN 'Pemerintah' ELSE '' END
        WHEN p_kdplat IS NOT NULL THEN
            'Kendaraan ' || CASE p_kdplat WHEN 'H' THEN 'Pribadi' WHEN 'K' THEN 'Umum'
                                          WHEN 'M' THEN 'Pemerintah' ELSE '' END
        WHEN p_roda IS NOT NULL THEN
            'Kendaraan ' || CASE WHEN p_roda = 4 THEN 'Roda 4' ELSE 'Roda 2 dan 3' END
        WHEN p_jnskendid IS NOT NULL AND p_jnskendid NOT IN ('0', '2', '4') THEN
            'Kendaraan ' || coalesce((SELECT j.jnskend FROM public.jnskendaraan j
                                      WHERE j.jnskendid = p_jnskendid LIMIT 1), p_jnskendid)
        ELSE ''
    END;

    RETURN QUERY
    WITH candidates AS MATERIALIZED (
        SELECT w.idwp, w.akhirskp, w.idkabkokta, w.idkecamatan, w.idkelurahan
        FROM public.masterwp w
        WHERE coalesce(w.insidentil, 'N') = 'N'
          AND w.akhirskp IS NOT NULL AND w.akhirskp <= v_cutoff
          AND (p_idkecamatan IS NULL OR w.idkecamatan = p_idkecamatan)
          AND (p_idkelurahan IS NULL OR w.idkelurahan = p_idkelurahan)
          AND (p_jnskendid IS NULL OR p_jnskendid IN ('0', '2', '4')
               OR w.jnskendid LIKE p_jnskendid || '%')
          AND (p_idmerk IS NULL OR w.idmerk = p_idmerk)
          AND (p_kdplat IS NULL OR w.kdplat = p_kdplat)
    ), objects AS MATERIALIZED (
        SELECT DISTINCT ON (v.idwp)
               v.idwp, v.objekbadanid, c.akhirskp, c.idkabkokta
        FROM public.vw_obyekbadan v
        JOIN candidates c ON c.idwp = v.idwp
        WHERE left(v.koderek, 8) = v_rek AND v.rodakend = ANY(v_roda)
        ORDER BY v.idwp, v.objekbadanid
    ), amounts AS MATERIALIZED (
        SELECT o.idwp, o.objekbadanid, o.akhirskp, o.idkabkokta,
               coalesce(sum(coalesce(tp.pokokpkb, 0) + coalesce(tp.pokokbbn, 0)), 0)::numeric AS pokok,
               coalesce(sum(coalesce(tp.dendapkb, 0) + coalesce(tp.dendabbn, 0)), 0)::numeric AS denda
        FROM objects o
        LEFT JOIN public.transpenagihan tp ON tp.idwp = o.idwp
        GROUP BY o.idwp, o.objekbadanid, o.akhirskp, o.idkabkokta
    ), grouped AS MATERIALIZED (
        SELECT a.idkabkokta, extract(year FROM a.akhirskp)::integer AS tahun,
               count(DISTINCT a.objekbadanid)::bigint AS jumlah,
               sum(a.pokok + a.denda)::numeric AS nilai
        FROM amounts a
        GROUP BY a.idkabkokta, extract(year FROM a.akhirskp)::integer
    ), wilayah AS (
        SELECT k.idkabkota::bigint AS idkabkota, k.nmkabkota::varchar AS nmkabkota
        FROM public.masterkabkota k
        -- SP_JNS_PAJAK_TGK mengembalikan seluruh MsKotaProp; @par hanya
        -- diteruskan ke SP_JNS_PAJAK_DI dan bukan filter wilayah hasil.
    )
    SELECT w.idkabkota, w.nmkabkota,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-14),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-14),0), v_tahun-14,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-13),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-13),0), v_tahun-13,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-12),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-12),0), v_tahun-12,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-11),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-11),0), v_tahun-11,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-10),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-10),0), v_tahun-10,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-9),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-9),0), v_tahun-9,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-8),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-8),0), v_tahun-8,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-7),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-7),0), v_tahun-7,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-6),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-6),0), v_tahun-6,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-5),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-5),0), v_tahun-5,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-4),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-4),0), v_tahun-4,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-3),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-3),0), v_tahun-3,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-2),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-2),0), v_tahun-2,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-1),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun-1),0), v_tahun-1,
           coalesce((SELECT g.jumlah FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun),0), coalesce((SELECT g.nilai FROM grouped g WHERE g.idkabkokta=w.idkabkota AND g.tahun=v_tahun),0), v_tahun,
           v_jab, v_nm, v_nip, v_jns
    FROM wilayah w ORDER BY w.idkabkota;
END;
$function$;

COMMENT ON FUNCTION public.sp_induk_semuatunggakan(integer,bigint,bigint,bigint,char,bigint,integer,varchar,integer,integer)
IS 'Rekap semua tunggakan, adaptasi SP_JNS_PAJAK @tgl=2 / SP_JNS_PAJAK_TGK / SP_JNS_PAJAK_DI.';
