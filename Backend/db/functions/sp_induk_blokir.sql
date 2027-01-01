-- Induk blokir; konversi dari SP_JNS_PAJAK (SQL Server) ke PostgreSQL.
-- Hanya menerima parameter yang memengaruhi data/filter laporan.
-- Periode menggunakan masterwp.tglblokir; kendaraan aktif blokir ditandai stblokir='1'.

DROP FUNCTION IF EXISTS public.sp_induk_blokir(
    varchar, varchar, varchar, char, varchar, integer, varchar, varchar,
    varchar, bigint, bigint, bigint, char, bigint, integer, varchar
);
DROP FUNCTION IF EXISTS public.sp_induk_blokir(
    integer, integer, integer, bigint, bigint, bigint, char, bigint, integer, varchar
);

CREATE OR REPLACE FUNCTION public.sp_induk_blokir(
    p_idbuat integer,
    p_bln integer,
    p_thn integer,
    p_idkabkota bigint DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_kdplat char(1) DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_jnskendid varchar DEFAULT NULL
)
RETURNS TABLE (
    obyekbadanid bigint, awalskp date, akhirskp date, tglskp date, tglblokir date,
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
    v_jn varchar;
    v_roda integer[];
    v_h char(1) := 'H';
    v_k char(1) := 'K';
    v_m char(1) := 'M';
BEGIN
    IF v_bln NOT BETWEEN 0 AND 12 THEN
        RAISE EXCEPTION 'p_bln harus 0 sampai 12, nilai diterima: %', v_bln
            USING ERRCODE = '22023';
    END IF;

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
    v_roda := CASE WHEN p_roda = 2 THEN ARRAY[2]
                   WHEN p_roda = 4 THEN ARRAY[4]
                   ELSE ARRAY[2,4] END;

    SELECT CASE WHEN coalesce(h.rekpkb,'') ~ '^\d+(\.\d+)+$'
                THEN left(h.rekpkb,8) ELSE '4.1.1.01' END
    INTO v_pkb FROM public.vw_header h LIMIT 1;

    SELECT coalesce(p.jabatan,''), coalesce(p.nama,''), coalesce(p.nip,'')
    INTO v_jb,v_nm,v_np
    FROM public.masterpegawai p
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
    WITH t AS MATERIALIZED (
        SELECT w.*,coalesce(mm.nmmerk,'') AS report_merk,
               trim(w.jnskendid)||' '||coalesce(j.jnskend,'') AS report_det_jenis,
               coalesce(k.akronim,'') AS report_nmper
        FROM public.masterwp w
        LEFT JOIN public.jnskendaraan j ON j.jnskendid=w.jnskendid
        LEFT JOIN public.mastermerk mm ON mm.idmerk=w.idmerk
        LEFT JOIN public.masterkecamatan c ON c.idkecamatan=w.idkecamatan
        LEFT JOIN public.masterkelurahan l ON l.idkelurahan=w.idkelurahan
        LEFT JOIN public.masterkabkota k ON k.idkabkota=c.idkabkota
        WHERE w.jnskendid LIKE v_jn||'%'
          AND (p_idkecamatan IS NULL OR w.idkecamatan = p_idkecamatan)
          AND (p_idkelurahan IS NULL OR w.idkelurahan = p_idkelurahan)
          AND coalesce(w.insidentil,'N')='N'
          AND w.akhirskp IS NOT NULL
          AND w.tglblokir IS NOT NULL
          AND extract(year FROM w.tglblokir) = v_thn
          AND extract(month FROM w.tglblokir) BETWEEN v_b1 AND v_b2
          AND (p_idkabkota IS NULL OR w.idkabkokta = p_idkabkota)
          AND (p_idmerk IS NULL OR w.idmerk = p_idmerk)
          AND w.kdplat IN (v_h,v_k,v_m)
          AND w.stblokir = '1'
    ), t2 AS MATERIALIZED (
        SELECT v.* FROM public.vw_obyekbadan v JOIN t ON t.idwp=v.idwp
        WHERE left(v.koderek,8)=v_pkb AND v.rodakend=ANY(v_roda)
    )
    SELECT b.objekbadanid,b.awalskp,b.akhirskp,b.tglskp,t.tglblokir,
           t.jnskendid::varchar,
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
    LEFT JOIN public.transpenagihan c ON c.idwp=b.idwp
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

COMMENT ON FUNCTION public.sp_induk_blokir(integer,integer,integer,bigint,bigint,bigint,char,bigint,integer,varchar)
IS 'Induk blokir aktif. Filter: periode tglblokir, p_idkabkota, p_idkecamatan, p_idkelurahan, p_kdplat, p_idmerk, p_roda, p_jnskendid.';
