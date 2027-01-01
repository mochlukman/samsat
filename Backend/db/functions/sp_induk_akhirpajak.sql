-- Induk akhir pajak; konversi dari SP_JNS_HARI (SQL Server).
-- Semua parameter filter sudah dipisah (p_kdplat/p_idmerk/p_roda/p_jnskendid).
-- Khusus p_tgl='H' untuk daftar kendaraan dengan AkhirSKP pada tanggal tertentu.

CREATE OR REPLACE FUNCTION public.sp_induk_akhirpajak(
    p_pemda varchar,
    p_badan varchar,
    p_telepon varchar,
    p_tgl char(1),
    p_bln1 varchar,
    p_idbuat integer,
    p_kota varchar,
    p_bln varchar,
    p_thn varchar,
    p_hari date DEFAULT NULL,
    p_idkecamatan bigint DEFAULT NULL,
    p_idkelurahan bigint DEFAULT NULL,
    p_idkabkota bigint DEFAULT NULL,
    p_kdplat char(1) DEFAULT NULL,
    p_idmerk bigint DEFAULT NULL,
    p_roda integer DEFAULT NULL,
    p_jnskendid varchar DEFAULT NULL
)
RETURNS TABLE (
    obyekbadanid bigint, awalskp date, akhirskp date, tglskp date,
    jenis varchar, tgldaftar timestamp without time zone, kohirid varchar,
    usahabadan varchar, warna varchar, obyekbadanno varchar, lokasikend varchar,
    wpid bigint, pemilik varchar, rodakend integer,
    groupblokir varchar, keteblokir varchar, tglhapus date,
    tgl_daftar date, tgl_ttp date, det_jenis varchar,
    vw_al_usaha text, namabadan varchar, norek text, nopoleks varchar,
    nmper varchar, ket1 integer, tglstnk date,
    sdstnk timestamp without time zone, platid varchar,
    nobpkb varchar, nostnkb varchar, daftarstnk varchar,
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
    v_roda integer[];
    v_h char(1) := 'H';
    v_k char(1) := 'K';
    v_m char(1) := 'M';
BEGIN
    IF p_tgl <> '1' THEN
        RAISE EXCEPTION 'sp_induk_akhirpajak khusus p_tgl=1, nilai diterima: %', p_tgl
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
          AND (p_idkecamatan IS NULL OR c.idkecamatan = p_idkecamatan)
          AND (p_idkelurahan IS NULL OR l.idkelurahan = p_idkelurahan)
          AND coalesce(w.insidentil,'N')='N'
          AND w.akhirskp IS NOT NULL
          AND (p_idmerk IS NULL OR w.idmerk = p_idmerk)
          AND w.kdplat IN (v_h,v_k,v_m)
          AND (p_hari IS NULL OR w.akhirskp = p_hari)
          AND (p_hari IS NOT NULL OR (
              extract(year FROM w.akhirskp) = v_thn
              AND extract(month FROM w.akhirskp) BETWEEN v_b1 AND v_b2
          ))
    ), t2 AS MATERIALIZED (
        SELECT v.* FROM public.vw_obyekbadan v JOIN t ON t.idwp=v.idwp
        WHERE left(v.koderek,8)=v_pkb AND v.rodakend=ANY(v_roda)
    )
    SELECT b.objekbadanid,b.awalskp,b.akhirskp,b.tglskp,t.jnskendid::varchar,
           b.tgldaftar,b.lastskp::varchar,b.idgroupusaha::varchar,b.warna::varchar,
           public.vnp(b.objekbadanno)::varchar,v_lok::varchar,t.idwp,v_pm::varchar,
           b.rodakend,
           coalesce(b.groupblokir,'')::varchar,
           coalesce(b.keteblokir,'')::varchar,
           b.tglhapus,b.tgldaftar,b.tglskp,
           t.report_det_jenis::varchar,
           b.vw_al_usaha,b.namabadan::varchar,
           b.koderek,t.nopollama::varchar,
           t.report_nmper::varchar,b.rodakend,
           b.tglstnk,b.sdstnk,b.kdplat::varchar,
           b.nobpkb::varchar,b.nostnkb::varchar,b.daftarstnk::varchar,
           b.nomesin::varchar,b.norangka::varchar,b.tglcetakstnk,
           t.tahunbuat,b.cylinder,b.nopollama::varchar,
           b.warna::varchar,t.report_merk::varchar,
           coalesce(mt.namatarif,'')::varchar,
           v_jb::varchar,v_nm::varchar,v_np::varchar
    FROM t2 b JOIN t ON t.idwp=b.idwp
    LEFT JOIN LATERAL (
        SELECT x.namatarif FROM public.mastertarif x
        WHERE x.idmerk=t.idmerk AND x.tipe=t.tipe AND x.thnbuat=t.tahunbuat
        ORDER BY x.idtarif LIMIT 1
    ) mt ON true;
END;
$function$;

COMMENT ON FUNCTION public.sp_induk_akhirpajak(varchar,varchar,varchar,char,varchar,integer,varchar,varchar,varchar,date,bigint,bigint,bigint,char,bigint,integer,varchar)
IS 'Induk akhir pajak (SP_JNS_HARI); khusus p_tgl=''1''. Filter akhirskp berdasarkan p_hari atau p_thn/p_bln.';