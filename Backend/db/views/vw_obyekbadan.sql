CREATE OR REPLACE VIEW public.vw_obyekbadan AS
SELECT
    o.idwpdata AS objekbadanid,
    o.objekbadanno,
    o.namabadan,
    p.nmjnspendapatan::text AS namajenispendapatan,
    coalesce(l.nmkelurahan, ''::varchar) AS kelurahan,
    coalesce(l.kodepos, ''::varchar) AS kodepos,
    coalesce(c.nmkecamatan, ''::varchar) AS kecamatan,
    coalesce(kt.nmkabkota, ''::varchar) AS kota,
    o.tgldaftar,
    o.tglsah,
    o.tglhapus,
    o.tglpendataan AS tgldata,
    o.idkecamatan,
    o.alamatbadan,
    o.idrw,
    o.idrt,
    o.telepon,
    o.fax,
    o.namapemilik,
    o.noktp,
    o.pekerjaan,
    p.stberharga::text AS flagjenispensapatan,
    o.selfassessment,
    ''::text AS masapendapatan,
    p.kdrek::text AS koderek,
    o.idjnsd,
    p.parentid,
    ''::text AS omzetbase,
    o.insidentil,
    ''::text AS omzetprosentase,
    o.alamat,
    o.keteblokir,
    o.groupblokir,
    o.kotapemilik,
    o.kecamatanpemilik,
    o.kelurahanpemilik,
    '0'::text AS omzetid,
    o.idgroupusaha,
    o.idlokasi,
    ''::text AS namalokasi,
    o.idklasifikasi,
    o.idwpdata,
    o.idwp,
    o.objekbadanno AS obn,
    btrim(
        CASE
            WHEN btrim(o.alamatbadan::text) IN ('', '-')
                THEN address.kecamatan || address.kelurahan || address.rt || address.rw
            ELSE replace(o.alamatbadan::text, '-', '') || address.rt || address.rw
                || address.kelurahan || address.kecamatan
        END || coalesce(' ' || kt.akronim::text, '')
    ) AS vw_alamat_stnk,
    o.tglmutasi,
    o.tgljualbeli,
    o.kodelokasi,
    o.nomordaftar,
    o.modelid,
    o.tglskp,
    o.awalskp,
    o.akhirskp,
    btrim(
        o.alamatbadan::text || address.rw || address.rt
        || coalesce(' ' || l.nmkelurahan::text, '')
        || coalesce(', ' || kt.akronim::text, '')
    ) AS vw_al_usaha,
    ''::text AS vw_al_pemilik,
    coalesce(kt.akronim, kt.nmkabkota)::text
        || coalesce(' - ' || c.nmkecamatan::text, '')
        || coalesce(' - ' || l.nmkelurahan::text, '') AS vw_wilayah,
    o.nopollama,
    o.lastskp,
    o.jnskendid,
    o.idmerk,
    o.tipe,
    o.tahunbuat,
    ''::text AS bbmid,
    o.cylinder,
    o.norangka,
    o.nomesin,
    o.nobpkb,
    o.milikid,
    o.kdguna,
    o.ke,
    o.warna,
    o.kdplat,
    o.nostnkb,
    o.daftarstnk,
    o.tglcetakstnk,
    o.tglstnk,
    o.sdstnk,
    o.nosah1,
    o.tglsah1,
    o.nosah2,
    o.tglsah2,
    o.nosah3,
    o.tglsah3,
    o.nosah4,
    o.tglsah4,
    (
        SELECT jr.roda
        FROM public.jnskendaraan AS jk
        LEFT JOIN public.jnsjr AS jr ON jk.jnsjrid = jr.jnsjrid
        WHERE jk.katid = p.katid
        LIMIT 1
    ) AS rodakend,
    o.idkelurahan AS lokkelid,
    o.laporjual,
    o.nikpemilik,
    o.notelppemilik,
    o.putih,
    -- Append legacy aliases so CREATE OR REPLACE keeps the existing column positions.
    o.idwpdata AS obyekbadanid,
    o.objekbadanno AS obyekbadanno,
    o.idkecamatan::text AS kecamatanbadan,
    o.idrw AS rwbadan,
    o.idrt AS rtbadan,
    o.telepon AS notelpbadan,
    o.fax AS nofaxbadan,
    p.stberharga::text AS flagjenispendapatan,
    o.selfassessment AS selfassesment,
    p.kdrek::text AS koderekening,
    o.idjnsd AS usahabadan,
    o.alamat AS alamatpemilik,
    o.keteblokir AS keteranganblokir,
    o.idgroupusaha AS grupusahaid,
    o.idlokasi AS lokasiid,
    o.idklasifikasi AS klasifikasiid,
    o.idwp AS wpid,
    o.nopollama AS nopoleks,
    o.jnskendid AS jenis,
    coalesce(o.idmerk::text, '') AS merkid,
    o.tahunbuat AS thnbuat,
    o.norangka AS rangka,
    o.nomesin AS mesin,
    o.kdguna AS gunaid,
    o.kdplat AS platid
FROM public.vw_msobyekbadan AS o
LEFT JOIN public.masterjnspendapatan AS p ON o.idjnsd = p.idjnsd
LEFT JOIN public.masterkabkota AS kt ON o.idkabkokta = kt.idkabkota
LEFT JOIN public.masterkecamatan AS c ON o.idkecamatan = c.idkecamatan
LEFT JOIN public.masterkelurahan AS l
    ON o.idkelurahan = l.idkelurahan AND o.idkecamatan = l.idkecamatan
LEFT JOIN public.masterrw AS w ON o.idrw = w.idrw AND o.idkelurahan = w.idkelurahan
LEFT JOIN public.masterrt AS t ON o.idrt = t.idrt AND o.idrw = t.idrw
CROSS JOIN LATERAL (
    SELECT
        CASE
            WHEN left(o.idkecamatan::text, 2) = '71' THEN ''
            ELSE coalesce(' ' || c.nmkecamatan::text, '')
        END AS kecamatan,
        coalesce(
            CASE WHEN left(o.idkecamatan::text, 1) = '7' THEN ' Kel. ' ELSE ' Ds. ' END
            || l.nmkelurahan::text,
            ''
        ) AS kelurahan,
        coalesce(' RT.' || t.kdrt::text, '') AS rt,
        coalesce(' RW.' || w.kdrw::text, '') AS rw
) AS address;
