CREATE OR REPLACE FUNCTION public.sp_datapemilik_periode(p_tahunbuat integer DEFAULT NULL::integer, p_jnskendid text DEFAULT NULL::text, p_roda integer DEFAULT NULL::integer, p_idkabkota bigint DEFAULT NULL::bigint, p_limit integer DEFAULT NULL::integer, p_mulai date DEFAULT NULL, p_sampai date DEFAULT NULL, p_idkecamatan bigint DEFAULT NULL, p_idkelurahan bigint DEFAULT NULL)
 RETURNS TABLE(roda integer, nopolisi character varying, namapemilik character varying, alamat character varying, tahunbuat integer, nilaipajak numeric, nilaijual numeric, jenis character varying, merk character varying, tipe character varying, cylinder integer, bbm character varying)
 LANGUAGE sql
 STABLE
AS $function$
    SELECT
        d.roda,
        a.objekbadanno AS nopolisi,
        a.namabadan AS namapemilik,
        a.alamat,
        a.tahunbuat,
        (
            SELECT m1.nilaitarif
            FROM public.mastertarif m1
            WHERE m1.idmerk = a.idmerk
              AND m1.tipe = a.tipe
              AND m1.thnbuat = a.tahunbuat
            LIMIT 1
        ) AS nilaipajak,
        (
            SELECT m2.nilaijual
            FROM public.mastertarif m2
            WHERE m2.idmerk = a.idmerk
              AND m2.tipe = a.tipe
              AND m2.thnbuat = a.tahunbuat
            LIMIT 1
        ) AS nilaijual,
        c.jnskend AS jenis,
        a.merk,
        a.tipe,
        a.cylinder,
        b.namabbm AS bbm
    FROM public.masterwp a
    LEFT JOIN public.masterbbm b ON a.kodebbm = b.kodebbm
    LEFT JOIN public.jnskendaraan c ON a.jnskendid = c.jnskendid
    LEFT JOIN public.jnsjr d ON c.jnsjrid = d.jnsjrid
    WHERE (p_tahunbuat IS NULL OR a.tahunbuat = p_tahunbuat)
      AND (p_jnskendid IS NULL OR a.jnskendid = p_jnskendid)
      AND (p_roda IS NULL OR d.roda = p_roda)
      AND (p_idkabkota IS NULL OR p_idkabkota = 0 OR a.idkabkokta = p_idkabkota)
    AND (p_mulai IS NULL OR (a.tgldaftar >= p_mulai AND a.tgldaftar < p_sampai))
    AND (p_idkecamatan IS NULL OR a.idkecamatan = p_idkecamatan)
    AND (p_idkelurahan IS NULL OR a.idkelurahan = p_idkelurahan)
    ORDER BY a.tahunbuat DESC
    LIMIT p_limit;
$function$;

CREATE OR REPLACE FUNCTION public.sp_ranmorbaru_periode(p_tgldaftar date DEFAULT NULL::date, p_jnskendid text DEFAULT NULL::text, p_roda integer DEFAULT NULL::integer, p_idkabkota bigint DEFAULT NULL::bigint, p_limit integer DEFAULT NULL::integer, p_mulai date DEFAULT NULL, p_sampai date DEFAULT NULL, p_idkecamatan bigint DEFAULT NULL, p_idkelurahan bigint DEFAULT NULL)
 RETURNS TABLE(roda integer, nopolisi character varying, jnskendid character, groupjeniskend text, idkabkokta bigint, tnk text, namapemilik character varying, alamat text, nobpkb character varying, merk character varying, tahun integer, tipe character varying, norangka character varying, nomesin character varying, warna character varying, sdstnk date, tglskp date, tgldaftar date)
 LANGUAGE sql
 STABLE
AS $function$
    SELECT
    e.roda,
    a.objekbadanno AS nopolisi,
    a.jnskendid,
    'Kendaraan ' || COALESCE(RTRIM(a.jnskendid)) || ' ' || COALESCE(RTRIM(d.jnskend)) AS groupjeniskend,
    a.idkabkokta,
    CASE
    WHEN a.kdplat = 'H' THEN 'Pribadi'
    WHEN a.kdplat = 'M' THEN 'Pemerintah'
    ELSE 'Umum'
    END AS tnk,
    a.namabadan AS namapemilik,
    'Kec ' || RTRIM(b.nmkecamatan) || ', ' || COALESCE(RTRIM(a.alamat),'') AS alamat,
    a.nobpkb,
    c.nmmerk as merk,
    a.tahunbuat as tahun,
    (select namatarif from public.mastertarif m where a.tipe=m.tipe and a.tahunbuat=m.thnbuat limit 1) as tipe,
    a.norangka,
    a.nomesin,
    a.warna,
    a.sdstnk,
    a.tglskp,
    a.tgldaftar
    FROM public.masterwp a
    LEFT JOIN public.masterkecamatan b
    ON a.idkecamatan = b.idkecamatan
    LEFT JOIN public.mastermerk c
    ON a.idmerk=c.idmerk
    LEFT JOIN public.jnskendaraan d
    ON a.jnskendid=D.jnskendid
    LEFT JOIN public.jnsjr e
    ON d.jnsjrid=e.jnsjrid
    WHERE 1=1
    AND (p_tgldaftar IS NULL OR a.tgldaftar = p_tgldaftar)
    AND (p_jnskendid IS NULL OR a.jnskendid = p_jnskendid)
    AND (p_roda IS NULL OR e.roda = p_roda)
    AND (p_idkabkota IS NULL OR a.idkabkokta = p_idkabkota)
    AND (p_mulai IS NULL OR (a.tgldaftar >= p_mulai AND a.tgldaftar < p_sampai))
    AND (p_idkecamatan IS NULL OR a.idkecamatan = p_idkecamatan)
    AND (p_idkelurahan IS NULL OR a.idkelurahan = p_idkelurahan)
    ORDER BY a.akhirskp DESC
    LIMIT p_limit;
$function$;

CREATE OR REPLACE FUNCTION public.sp_mutasikeluar_periode(p_periode integer DEFAULT NULL::integer, p_jnskendid text DEFAULT NULL::text, p_roda integer DEFAULT NULL::integer, p_idkabkota bigint DEFAULT NULL::bigint, p_limit integer DEFAULT NULL::integer, p_mulai date DEFAULT NULL, p_sampai date DEFAULT NULL, p_idkecamatan bigint DEFAULT NULL, p_idkelurahan bigint DEFAULT NULL)
 RETURNS TABLE(roda integer, nopolisi character varying, jnskendid character, groupjeniskend text, idkabkokta bigint, tnk text, namapemilik character varying, alamat text, nobpkb character varying, merk character varying, tahun integer, tipe character varying, norangka character varying, nomesin character varying, warna character varying, tanggalmasuk timestamp without time zone, nopollama character varying)
 LANGUAGE sql
 STABLE
AS $function$
    SELECT
    e.roda,
    a.objekbadanno AS nopolisi,
    a.jnskendid,
    'Kendaraan ' || COALESCE(RTRIM(a.jnskendid)) || ' ' || COALESCE(RTRIM(d.jnskend)) AS groupjeniskend,
    a.idkabkokta,
    CASE
    WHEN a.kdplat = 'H' THEN 'Pribadi'
    WHEN a.kdplat = 'M' THEN 'Pemerintah'
    ELSE 'Umum'
    END AS tnk,
    a.namabadan AS namapemilik,
    'Kec ' || RTRIM(b.nmkecamatan) || ', ' || COALESCE(RTRIM(a.alamat),'') AS alamat,
    a.nobpkb,
    c.nmmerk as merk,
    a.tahunbuat as tahun,
    (select namatarif from public.mastertarif m where a.tipe=m.tipe and a.tahunbuat=m.thnbuat limit 1) as tipe,
    a.norangka,
    a.nomesin,
    a.warna,
    a.dateupdhist as tanggalmasuk,
    a.nopollama
    FROM public.masterhistory a
    LEFT JOIN public.masterkecamatan b
    ON a.idkecamatan = b.idkecamatan
    LEFT JOIN public.mastermerk c
    ON a.idmerk=c.idmerk
    LEFT JOIN public.jnskendaraan d
    ON a.jnskendid=D.jnskendid
    LEFT JOIN public.jnsjr e
    ON d.jnsjrid=e.jnsjrid
    WHERE 1=1 and left(kdhist,2)='mk'
    AND (p_periode IS NULL OR EXTRACT(YEAR FROM a.dateupdhist) = p_periode)
    AND (p_jnskendid IS NULL OR a.jnskendid = p_jnskendid)
    AND (p_roda IS NULL OR e.roda = p_roda)
    AND (p_idkabkota IS NULL OR a.idkabkokta = p_idkabkota)
    AND (p_mulai IS NULL OR (a.dateupdhist >= p_mulai AND a.dateupdhist < p_sampai))
    AND (p_idkecamatan IS NULL OR a.idkecamatan = p_idkecamatan)
    AND (p_idkelurahan IS NULL OR a.idkelurahan = p_idkelurahan)
    ORDER BY a.tahunbuat DESC
    LIMIT p_limit;
$function$;

CREATE OR REPLACE FUNCTION public.sp_induk_tglakhirpajak_periode(p_hari date, p_idbuat integer, p_idkecamatan bigint DEFAULT NULL::bigint, p_idkelurahan bigint DEFAULT NULL::bigint, p_idkabkota bigint DEFAULT NULL::bigint, p_kdplat character DEFAULT NULL::bpchar, p_idmerk bigint DEFAULT NULL::bigint, p_roda integer DEFAULT NULL::integer, p_jnskendid character varying DEFAULT NULL::character varying, p_mulai date DEFAULT NULL, p_sampai date DEFAULT NULL)
 RETURNS TABLE(obyekbadanid bigint, awalskp date, akhirskp date, tglskp date, jenis character varying, tgldaftar timestamp without time zone, kohirid character varying, usahabadan character varying, warna character varying, obyekbadanno character varying, lokasikend character varying, wpid bigint, pemilik character varying, rodakend integer, groupblokir character varying, keteblokir character varying, tglhapus date, tgl_daftar date, tgl_ttp date, det_jenis character varying, vw_al_usaha text, namabadan character varying, norek text, nopoleks character varying, nmper character varying, ket1 integer, tglstnk date, sdstnk timestamp without time zone, platid character varying, nobpkb character varying, nostnkb character varying, daftarstnk character varying, mesin character varying, rangka character varying, tglcetakstnk date, thnbuat integer, cylinder integer, nopollama character varying, warna2 character varying, merk character varying, tipe character varying, jab character varying, nm character varying, nip character varying)
 LANGUAGE plpgsql
AS $function$

DECLARE
    v_lok varchar := '';
    v_pkb varchar := '4.1.1.01';
    v_jb varchar := '';
    v_nm varchar := '';
    v_np varchar := '';
    v_pm varchar := '';
    v_jn varchar;
    v_roda integer[];
    v_h char(1) := 'H';
    v_k char(1) := 'K';
    v_m char(1) := 'M';
BEGIN
-- Lokasi kecamatan/kelurahan
    IF p_idkecamatan IS NOT NULL THEN
        SELECT 'Kecamatan '||c.nmkecamatan INTO v_lok
        FROM public.masterkecamatan c WHERE c.idkecamatan = p_idkecamatan LIMIT 1;
    END IF;
    IF p_idkelurahan IS NOT NULL THEN
        SELECT concat_ws(' - ', nullif(v_lok,''), 'Kelurahan '||l.nmkelurahan) INTO v_lok
        FROM public.masterkelurahan l WHERE l.idkelurahan = p_idkelurahan LIMIT 1;
    END IF;
    v_lok := coalesce(v_lok, '');

    -- Filter plat
    IF p_kdplat IS NOT NULL THEN
        IF p_kdplat = 'H' THEN v_k:='H'; v_m:='H';
        ELSIF p_kdplat = 'K' THEN v_h:='K'; v_m:='K';
        ELSE v_k:='M'; v_h:='M'; END IF;
    END IF;

    v_jn := coalesce(p_jnskendid, '');
    v_roda := CASE WHEN p_roda = 2 THEN ARRAY[2]
                   WHEN p_roda = 4 THEN ARRAY[4]
                   ELSE ARRAY[2,4] END;

    -- Data pegawai penandatangan
    SELECT coalesce(p.jabatan,''), coalesce(p.nama,''), coalesce(p.nip,'')
    INTO v_jb,v_nm,v_np
    FROM public.masterpegawai p WHERE p.idpegawai=p_idbuat LIMIT 1;

    -- Nama kabkota untuk pemilik
    IF p_idkabkota IS NOT NULL THEN
        SELECT coalesce(k.nmkabkota,'') INTO v_pm
        FROM public.masterkabkota k WHERE k.idkabkota = p_idkabkota LIMIT 1;
    END IF;
    v_pm := coalesce(v_pm, '');

    -- Rekening PKB dari vw_header
    SELECT CASE WHEN coalesce(h.rekpkb,'') ~ '^\d+(\.\d+)+$'
                THEN left(h.rekpkb,8) ELSE '4.1.1.01' END
    INTO v_pkb FROM public.vw_header h LIMIT 1;

    RETURN QUERY
    WITH t AS MATERIALIZED (
        SELECT w.idwp, w.jnskendid, w.nopollama, w.idmerk, w.tipe, w.tahunbuat,
               w.kdplat,
               coalesce(mm.nmmerk,'') AS report_merk,
               trim(w.jnskendid)||' '||coalesce(j.jnskend,'') AS report_det_jenis,
               coalesce(k2.akronim,'') AS report_nmper
        FROM public.masterwp w
        LEFT JOIN public.jnskendaraan j ON j.jnskendid=w.jnskendid
        LEFT JOIN public.mastermerk mm ON mm.idmerk=w.idmerk
        LEFT JOIN public.masterkecamatan c ON c.idkecamatan=w.idkecamatan
        LEFT JOIN public.masterkelurahan l ON l.idkelurahan=w.idkelurahan
        LEFT JOIN public.masterkabkota k2 ON k2.idkabkota=c.idkabkota
        WHERE w.insidentil='N'
          AND w.akhirskp IS NOT NULL
          AND w.jnskendid LIKE v_jn||'%'
          AND w.kdplat IN (v_h,v_k,v_m)
          AND ((p_mulai IS NULL AND w.akhirskp = p_hari) OR (w.akhirskp >= p_mulai AND w.akhirskp < p_sampai))
          AND (p_idkabkota IS NULL OR c.idkabkota = p_idkabkota)
          AND (p_idkecamatan IS NULL OR c.idkecamatan = p_idkecamatan)
          AND (p_idkelurahan IS NULL OR l.idkelurahan = p_idkelurahan)
          AND (p_idmerk IS NULL OR w.idmerk = p_idmerk)
    ), t2 AS MATERIALIZED (
        SELECT v.* FROM public.vw_obyekbadan v
        WHERE v.idwp IN (SELECT t.idwp FROM t)
          AND left(v.koderek,8)=v_pkb
          AND v.rodakend=ANY(v_roda)
    )
    SELECT b.objekbadanid,b.awalskp,b.akhirskp,b.tglskp,t.jnskendid::varchar,
           b.tgldaftar::timestamp,b.lastskp::varchar,b.idgroupusaha::varchar,
           b.warna::varchar,
           public.vnp(b.objekbadanno)::varchar,v_lok::varchar,t.idwp,v_pm::varchar,
           b.rodakend,
           coalesce(b.groupblokir,'')::varchar,
           coalesce(b.keteblokir,'')::varchar,
           b.tglhapus,b.tgldaftar,b.tglskp,
           t.report_det_jenis::varchar,
           b.vw_al_usaha,b.namabadan::varchar,
           b.koderek::text,t.nopollama::varchar,
           t.report_nmper::varchar,b.rodakend,
           b.tglstnk,b.sdstnk::timestamp,b.kdplat::varchar,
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
          AND EXISTS (SELECT 1 FROM public.jnstarif jt WHERE jt.kdjnstarif=x.kdjnstarif AND jt.jnskendid=t.jnskendid)
        ORDER BY x.idtarif LIMIT 1
    ) mt ON true;
END;
$function$;
