CREATE OR REPLACE FUNCTION public.sp_lh_pbkp_luar(
    p_bend integer,
    p_tgl timestamp without time zone
)
RETURNS TABLE(
    bbn numeric,
    bbndnd numeric,
    dnd numeric,
    pkb numeric,
    obn character varying,
    skp character varying
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_upt integer;
    v_wil character varying;
BEGIN
    PERFORM set_config('client_min_messages', 'warning', true);

    SELECT p.idupt, right(replace(u.kdupt, '.', ''), 2)
    INTO v_upt, v_wil
    FROM masterpegawai p
    LEFT JOIN masterupt u ON u.idupt = p.idupt
    WHERE p.idpegawai = p_bend
    LIMIT 1;

    RETURN QUERY
    WITH bend AS (
        SELECT
            b.idbend,
            right(replace(u.kdupt, '.', ''), 2) AS pay_wil
        FROM masterbendahara b
        JOIN masterpegawai p ON p.idpegawai = b.idpegawai
        JOIN masterupt u ON u.idupt = p.idupt
    ),
    valid_pay AS (
        SELECT
            sp.keterangan,
            sp.nokohir,
            sp.idkohir,
            op.obn::varchar AS row_obn,
            op.koderek,
            op.jenis,
            CASE
                WHEN op.koderek LIKE '4.1.1.01%' THEN '1'
                WHEN op.koderek LIKE '4.1.1.03%' THEN '2'
                ELSE left(coalesce(d.transid, ''), 1)
            END AS grp,
            sp.jmlbayar::numeric AS bayar,
            sp.jmlbayardenda::numeric AS denda
        FROM transpembayaran sp
        JOIN bend ON bend.idbend = sp.idbend
        JOIN report_penetapanomzet_cache op
            ON op.nokohir = sp.nokohir
           AND op.idkohir = sp.idkohir
        JOIN masterjnspendapatan j
            ON j.kdrek = op.koderek
        LEFT JOIN transpendataandet d
            ON d.nokohir = sp.nokohir
        WHERE sp.tglbayar = p_tgl
          AND op.ownerskr = v_upt
          AND bend.pay_wil <> v_wil
          AND j.kdrek NOT LIKE '4.1.4%'
          AND j.kdrek NOT LIKE '4.9%'
          AND j.stberharga = 'S'
          AND NOT EXISTS (
              SELECT 1
              FROM transdatakohir n
              JOIN transpembayaran s2 ON s2.idkohir = n.idkohir
              WHERE n.idkohir = sp.idkohir
                AND n.ntpd IS NULL
                AND right(s2.keterangan, 8) = '00000000'
          )
    ),
    pkb_rows AS (
        SELECT
            vp.keterangan,
            vp.idkohir,
            vp.row_obn,
            sum(vp.bayar)::numeric AS pkb,
            sum(vp.denda)::numeric AS dnd
        FROM valid_pay vp
        WHERE grp = '1'
        GROUP BY vp.keterangan, vp.idkohir, vp.row_obn
    ),
    bbn_rows AS (
        SELECT
            vp.keterangan,
            vp.idkohir,
            sum(vp.bayar)::numeric AS bbn,
            sum(vp.denda)::numeric AS bbndnd
        FROM valid_pay vp
        WHERE grp = '2'
        GROUP BY vp.keterangan, vp.idkohir
    )
    SELECT
        coalesce(b.bbn, 0)::numeric AS bbn,
        coalesce(b.bbndnd, 0)::numeric AS bbndnd,
        coalesce(p.dnd, 0)::numeric AS dnd,
        coalesce(p.pkb, 0)::numeric AS pkb,
        p.row_obn::varchar AS obn,
        p.idkohir::varchar AS skp
    FROM pkb_rows p
    LEFT JOIN bbn_rows b
        ON b.keterangan = p.keterangan
       AND b.idkohir = p.idkohir;
END;
$function$;
