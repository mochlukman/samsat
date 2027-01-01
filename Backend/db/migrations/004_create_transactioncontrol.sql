BEGIN;

CREATE TABLE IF NOT EXISTS public.transactioncontrol (
    jenispendapatanid text PRIMARY KEY,
    namatransaksi text NOT NULL,
    yeartransaksi varchar(2) NOT NULL,
    monthtransaksi varchar(2) NOT NULL,
    lastnum integer NOT NULL,
    lastdate timestamp(3) without time zone NOT NULL,
    resettype varchar(1) NOT NULL
);

INSERT INTO public.transactioncontrol (
    jenispendapatanid, namatransaksi, yeartransaksi, monthtransaksi,
    lastnum, lastdate, resettype
)
VALUES
    ('AB_KDBYR', 'AB Kode Bayar', '25', '1 ', 0, '2025-07-07 00:00:00.000', 'Y'),
    ('AB_KOHIRID', 'AB Nomor SKP', '25', '1 ', 18, '2026-04-27 10:36:18.413', 'Y'),
    ('AB_NOKOHIR', 'AB ID SKP', '25', '1 ', 18, '2026-04-27 10:36:18.430', 'Y'),
    ('AB_NTPD', 'AB NTPD', '25', '1 ', 0, '2025-07-07 00:00:00.000', 'Y'),
    ('AB_SPT', 'AB Pendataan', '25', '1 ', 26, '2026-04-27 10:50:05.603', 'Y'),
    ('AB_SSPD', 'AB Nomor TBP', '25', '1 ', 0, '2025-07-07 00:00:00.000', 'Y'),
    ('KDBYR', 'Kode Bayar', '21', '1 ', 45403, '2026-05-11 12:00:10.793', 'Y'),
    ('KOHIRID', 'Nomor SKP', '21', '1 ', 53537, '2026-05-11 12:00:58.313', 'Y'),
    ('NOKOHIR', 'ID SKP', '21', '1 ', 140908, '2026-05-11 12:00:58.327', 'Y'),
    ('NOMORSPT', 'ID Pendataan', '21', '1 ', 144120, '2026-05-11 12:00:54.110', 'Y'),
    ('NOSSPD', 'Nomor TBP', '21', '1 ', 140563, '2026-05-11 12:00:10.670', 'Y'),
    ('NTPD', 'Kode NTPD', '21', '1 ', 42054, '2026-05-11 12:00:48.857', 'Y'),
    ('SAH', 'NPWPD', '21', '1 ', 0, '2021-01-01 00:00:00.000', 'N')
ON CONFLICT (jenispendapatanid) DO NOTHING;

-- Carry forward SPTs already issued by PostgreSQL before switching counters.
DO $$
DECLARE
    previous_counter integer;
    current_spt_max integer;
    historical_spt_max integer;
BEGIN
    IF to_regclass('public.pendataan_spt_counter') IS NOT NULL THEN
        SELECT last_num INTO previous_counter
        FROM public.pendataan_spt_counter
        WHERE code = 'NOMORSPT';
    END IF;

    IF to_regclass('public.transpendataan') IS NOT NULL THEN
        SELECT max(right(spt, 6)::integer) INTO current_spt_max
        FROM public.transpendataan
        WHERE spt ~ '^[0-9]{8}$';
    END IF;

    IF to_regclass('public.transhistpendataan') IS NOT NULL THEN
        SELECT max(right(spt, 6)::integer) INTO historical_spt_max
        FROM public.transhistpendataan
        WHERE spt ~ '^[0-9]{8}$';
    END IF;

    UPDATE public.transactioncontrol
    SET lastnum = greatest(previous_counter, current_spt_max, historical_spt_max)
    WHERE jenispendapatanid = 'NOMORSPT'
      AND lastnum < greatest(previous_counter, current_spt_max, historical_spt_max);
END
$$;

COMMIT;
