-- Induk teguran; hanya parameter yang dipakai oleh laporan/frontend.
DROP FUNCTION IF EXISTS public.sp_induk_teguran(varchar,varchar,varchar,char,varchar,integer,varchar,varchar,varchar,bigint,bigint,bigint,char,bigint,integer,varchar);

CREATE OR REPLACE FUNCTION public.sp_induk_teguran(
    p_idbuat integer,
    p_idkabkota bigint,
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
    obyekbadanid bigint, awalskp date, akhirskp date, tglskp date,
    jenis varchar, tgldaftar timestamp without time zone, kohirid varchar,
    usahabadan varchar, warna varchar, obyekbadanno varchar, lokasikend varchar,
    wpid bigint, pemilik varchar, rodakend integer, det_jenis varchar,
    vw_al_usaha text, namabadan varchar, norek text, nopoleks varchar,
    nmper varchar, ket1 integer, sdstnk timestamp without time zone,
    platid varchar, mesin varchar, rangka varchar, thnbuat integer, merk varchar,
    pokok numeric, denda numeric, telp text, swd numeric, tipe varchar,
    jab varchar, nm varchar, nip varchar
)
LANGUAGE plpgsql
SECURITY INVOKER
AS $function$
DECLARE
    -- Semua parameter filter sudah dipisah, tidak perlu parsing.
    v_lok varchar := '';
    v_pkb varchar := '4.1.1.01';
    v_jb varchar := '';
    v_nm varchar := '';
    v_np varchar := '';
    v_pm varchar := '';

    v_bln integer := coalesce(p_bln, 0);
    v_thn integer := p_thn;
    v_b1 integer;
    v_b2 integer;
    v_tgl_awal date;
    v_tgl_akhir date;
    v_jn varchar;
    v_roda integer[];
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
        FROM public.masterkelurahan l
        WHERE l.idkelurahan = p_idkelurahan LIMIT 1;
    END IF;
    v_lok := coalesce(v_lok, '');

    -- Filter TNK (plat) via p_kdplat: NULL=ALL, 'H','K','M'=spesifik
    IF p_kdplat IS NOT NULL THEN
        IF p_kdplat = 'H' THEN v_k:='H'; v_m:='H';
        ELSIF p_kdplat = 'K' THEN v_h:='K'; v_m:='K';
        ELSE v_k:='M'; v_h:='M'; END IF;
    END IF;

    -- Filter jenis kendaraan dari p_jnskendid: NULL=ALL, 'A01'=filter prefix
    v_jn := coalesce(p_jnskendid, '');

    -- Filter roda dari p_roda: NULL=ALL(2&4), 2=roda2, 4=roda4
    v_roda := CASE WHEN p_roda = 2 THEN ARRAY[2]
                   WHEN p_roda = 4 THEN ARRAY[4]
                   ELSE ARRAY[2,4] END;

    SELECT CASE WHEN coalesce(h.rekpkb,'') ~ '^\d+(\.\d+)+$'
                THEN left(h.rekpkb,8) ELSE '4.1.1.01' END
    INTO v_pkb FROM public.vw_header h LIMIT 1;

    SELECT coalesce(p.jabatan,''),
           coalesce(p.nama,''),coalesce(p.nip,'')
    INTO v_jb,v_nm,v_np
    FROM public.masterpegawai p
    WHERE p.idpegawai=p_idbuat LIMIT 1;

    SELECT coalesce(k.nmkabkota,'') INTO v_pm
        FROM public.masterkabkota k
        WHERE k.idkabkota = p_idkabkota
        LIMIT 1;
    v_pm := coalesce(v_pm, '');

    IF v_bln NOT BETWEEN 0 AND 12 OR v_thn < 1900 OR v_thn > 9999 THEN
        RAISE EXCEPTION 'Periode laporan tidak valid: bulan %, tahun %', v_bln, v_thn
            USING ERRCODE = '22023';
    END IF;

    v_b1 := CASE WHEN v_bln=0 THEN 1 ELSE v_bln END;
    v_b2 := CASE WHEN v_bln=0 THEN 12 ELSE v_bln END;
    IF v_thn=extract(year FROM current_date)::integer AND v_bln=0 THEN
        v_b2:=extract(month FROM current_date)::integer;
    END IF;
    v_tgl_awal := make_date(v_thn, v_b1, 1);
    v_tgl_akhir := (make_date(v_thn, v_b2, 1) + interval '1 month')::date;

    RETURN QUERY
    WITH teguran AS MATERIALIZED (
        SELECT x.*
        FROM public.transpenagihan x
        WHERE x.tglteguran >= v_tgl_awal
          AND x.tglteguran < v_tgl_akhir
    ), eligible AS (
        SELECT DISTINCT x.idwp FROM teguran x
    ), t AS MATERIALIZED (
        SELECT w.*,coalesce(mm.nmmerk,'') AS report_merk,
               trim(w.jnskendid)||' '||coalesce(j.jnskend,'') AS report_det_jenis,
               coalesce(k.akronim,'') AS report_nmper
        FROM public.masterwp w
        JOIN eligible e ON e.idwp=w.idwp
        LEFT JOIN public.jnskendaraan j ON j.jnskendid=w.jnskendid
        LEFT JOIN public.mastermerk mm ON mm.idmerk=w.idmerk
        LEFT JOIN public.masterkecamatan c ON c.idkecamatan=w.idkecamatan
        LEFT JOIN public.masterkelurahan l ON l.idkelurahan=w.idkelurahan
        LEFT JOIN public.masterkabkota k ON k.idkabkota=c.idkabkota
        WHERE w.jnskendid LIKE v_jn||'%'
          AND w.idkabkokta = p_idkabkota
          AND (p_idkecamatan IS NULL OR c.idkecamatan = p_idkecamatan)
          AND (p_idkelurahan IS NULL OR l.idkelurahan = p_idkelurahan)
          AND coalesce(w.insidentil,'N')='N'
          AND w.akhirskp IS NOT NULL
          AND (p_idmerk IS NULL OR w.idmerk = p_idmerk)
          AND w.kdplat IN (v_h,v_k,v_m)
          
    ), t2 AS MATERIALIZED (
        SELECT v.* FROM public.vw_obyekbadan v JOIN t ON t.idwp=v.idwp
        WHERE left(v.koderek,8)=v_pkb AND v.rodakend=ANY(v_roda)
    )
    SELECT b.objekbadanid,b.awalskp,b.akhirskp,b.tglskp,t.jnskendid::varchar,
           c.tglteguran,b.lastskp::varchar,b.idgroupusaha::varchar,b.warna::varchar,
           public.vnp(b.objekbadanno)::varchar,v_lok::varchar,t.idwp,v_pm::varchar,
           b.rodakend,t.report_det_jenis::varchar,b.vw_al_usaha,b.namabadan::varchar,
           b.koderek,b.nopollama::varchar,t.report_nmper::varchar,b.rodakend,
           c.masaakhir,b.kdplat::varchar,b.nomesin::varchar,coalesce(pg.nama,'')::varchar,
           t.tahunbuat,t.report_merk::varchar,
           coalesce(c.pokokpkb,0)+coalesce(c.pokokbbn,0),
           coalesce(c.dendapkb,0)+coalesce(c.dendabbn,0),
           concat_ws(' ',nullif(trim(b.telepon),'-'),nullif(trim(b.fax),'-')),
           coalesce(c.pokokswd,0)+coalesce(c.dendaswd,0),coalesce(mt.namatarif,'')::varchar,
           v_jb::varchar,v_nm::varchar,v_np::varchar
    FROM t2 b JOIN t ON t.idwp=b.idwp
    JOIN teguran c ON c.idwp=b.idwp
    LEFT JOIN public.masterpegawai pg
      ON pg.idpegawai=CASE WHEN trim(coalesce(c.petugas,''))~'^\d+$'
                           THEN trim(c.petugas)::bigint END
    LEFT JOIN LATERAL (
        SELECT x.namatarif FROM public.mastertarif x
        WHERE x.idmerk=t.idmerk AND x.tipe=t.tipe AND x.thnbuat=t.tahunbuat
        ORDER BY x.idtarif LIMIT 1
    ) mt ON true;
END;
$function$;

COMMENT ON FUNCTION public.sp_induk_teguran(integer,bigint,bigint,bigint,char,bigint,integer,varchar,integer,integer)
IS 'Induk teguran; parameter laporan disederhanakan dan transaksi teguran dibatasi pada periode laporan.';

DROP FUNCTION IF EXISTS public.sp_jns_pajak_teguran(varchar,varchar,varchar,varchar,char,varchar,integer,varchar,varchar,varchar,varchar,varchar,varchar);
DROP FUNCTION IF EXISTS public.sp_jns_pajak(varchar,varchar,varchar,varchar,char,varchar,integer,varchar,varchar,varchar,varchar,varchar,varchar);
DROP FUNCTION IF EXISTS public.sp_jns_pajak_di(char,varchar,integer,varchar,varchar,varchar,varchar,varchar,varchar,varchar,varchar,varchar,varchar,varchar,varchar,varchar,varchar,char,varchar,varchar);
