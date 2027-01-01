BEGIN;

UPDATE public.jnsplat AS p
SET
    plat         = v.plat,
    pu           = v.pu,
    platjr       = v.platjr,
    numpkb       = v.numpkb,
    numbbn1      = 12.5000,
    numbbn2      = 0.0000,
    umorg        = v.umum_rate,
    umbrg        = v.umum_rate,
    dnumpkb      = 2.0000,
    dnumbbn      = 2.0000,
    dumorg       = v.umum_rate,
    dumbrg       = v.umum_rate,
    abpkb        = 0.2000,
    abbbn1       = 0.7500,
    abbbn2       = 0.0000,
    numfiskal    = 2.0000,
    snid         = v.snid,
    opspkb       = 66.0000,
    opsbbn       = 66.0000,
    opsnumpkb    = v.opsnumpkb,
    opsnumbbn1   = 12.0000,
    opsnumbbn2   = 0.0000,
    opsdnumpkb   = 2.0000,
    opsdnumbbn   = 2.0000,
    minnumpkb    = v.minnumpkb,
    minnumbbn1   = 37.0000,
    minnumbbn2   = 0.0000,
    updated_at   = CURRENT_TIMESTAMP
FROM (
    VALUES
        ('H', 'HITAM',  'P', 1, 1.5000, 100.0000, '1', 1.2000, 24.7000),
        ('K', 'KUNING', 'U', 2, 1.0000,  60.0000, '2', 0.5000,  0.0000),
        ('M', 'MERAH',  'P', 4, 1.0000, 100.0000, '3', 0.5000,  0.0000)
) AS v(kdplat, plat, pu, platjr, numpkb, umum_rate, snid, opsnumpkb, minnumpkb)
WHERE p.kdplat = v.kdplat
RETURNING p.kdplat, p.plat, p.numpkb, p.opsnumpkb, p.opsnumbbn1,
          p.minnumpkb, p.minnumbbn1, p.opspkb, p.opsbbn;

COMMIT;
