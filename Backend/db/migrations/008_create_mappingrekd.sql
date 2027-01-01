BEGIN;

DO $$
BEGIN
    IF to_regclass('public.masterrekening') IS NOT NULL
       AND to_regclass('public.mappingrekd') IS NULL THEN
        ALTER TABLE public.masterrekening RENAME TO mappingrekd;
        ALTER TABLE public.mappingrekd RENAME COLUMN noid TO idmap;
        ALTER TABLE public.mappingrekd RENAME CONSTRAINT masterrekening_pkey TO pk_mappingrekd;
        ALTER TABLE public.mappingrekd
            ALTER COLUMN rekid TYPE integer USING rekid::integer,
            ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN created_by varchar(50),
            ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN updated_by varchar(50),
            DROP CONSTRAINT IF EXISTS masterrekening_pkb1_fkey,
            DROP CONSTRAINT IF EXISTS masterrekening_pkb2_fkey;
    END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.mappingrekd (
    idmap integer NOT NULL,
    rekid integer NOT NULL,
    pkb1 integer,
    pkb2 integer,
    mincc integer,
    maxcc integer,
    kendpkb varchar(5),
    created_at timestamptz NOT NULL DEFAULT now(),
    created_by varchar(50),
    updated_at timestamptz NOT NULL DEFAULT now(),
    updated_by varchar(50),
    CONSTRAINT pk_mappingrekd PRIMARY KEY (idmap)
) TABLESPACE pg_default;

-- If the new table already existed, bring across any missing legacy mappings.
DO $$
BEGIN
    IF to_regclass('public.masterrekening') IS NOT NULL THEN
        INSERT INTO public.mappingrekd (idmap, rekid, pkb1, pkb2, mincc, maxcc, kendpkb)
        SELECT noid, rekid::integer, pkb1, pkb2, mincc, maxcc, kendpkb
        FROM public.masterrekening
        ON CONFLICT (idmap) DO NOTHING;
    END IF;
END;
$$;

-- Load the MsRekening snapshot before enforcing the foreign keys on future writes.
INSERT INTO public.mappingrekd (idmap, rekid, pkb1, pkb2, mincc, maxcc, kendpkb)
VALUES
    (1, 30, 11, NULL, NULL, NULL, NULL),
    (2, 31, 14, NULL, NULL, NULL, NULL),
    (3, 33, 15, NULL, NULL, NULL, NULL),
    (4, 36, 18, NULL, NULL, NULL, NULL),
    (5, 37, 19, NULL, NULL, NULL, NULL),
    (6, 41, 22, NULL, NULL, NULL, NULL),
    (7, 42, 24, NULL, NULL, NULL, NULL),
    (8, 43, 26, NULL, NULL, NULL, NULL),
    (9, 45, NULL, NULL, 0, 49, 'AD'),
    (10, 47, 22, 24, 0, 2400, 'E'),
    (11, 48, 26, 243, 50, 250, 'D'),
    (12, 49, NULL, NULL, 251, 1000000, 'D'),
    (13, 50, 6, 18, 0, 2400, 'AC'),
    (14, 51, 11, 19, 0, 1600, 'AC'),
    (15, 52, 14, 212, 0, 2400, 'AB'),
    (16, 53, 15, 213, 1601, 2400, 'ABC'),
    (17, 54, NULL, NULL, 2401, 1000000, 'ABCE'),
    (18, 8, 6, NULL, NULL, NULL, NULL),
    (19, 180, 179, NULL, NULL, NULL, NULL),
    (20, 182, 181, NULL, NULL, NULL, NULL),
    (21, 184, 183, NULL, NULL, NULL, NULL),
    (22, 186, 185, NULL, NULL, NULL, NULL),
    (23, 188, 187, NULL, NULL, NULL, NULL),
    (24, 190, 189, NULL, NULL, NULL, NULL),
    (25, 192, 191, NULL, NULL, NULL, NULL),
    (26, 194, 193, NULL, NULL, NULL, NULL),
    (27, 196, 195, NULL, NULL, NULL, NULL),
    (28, 198, 197, NULL, NULL, NULL, NULL),
    (29, 199, 200, NULL, NULL, NULL, NULL),
    (30, 202, 201, NULL, NULL, NULL, NULL),
    (31, 204, 203, NULL, NULL, NULL, NULL),
    (32, 205, 206, NULL, NULL, NULL, NULL),
    (33, 208, 207, NULL, NULL, NULL, NULL),
    (34, 210, 209, NULL, NULL, NULL, NULL),
    (35, 211, 212, NULL, NULL, NULL, NULL),
    (36, 214, 213, NULL, NULL, NULL, NULL),
    (37, 216, 215, NULL, NULL, NULL, NULL),
    (38, 218, 217, NULL, NULL, NULL, NULL),
    (39, 220, 219, NULL, NULL, NULL, NULL),
    (40, 222, 221, NULL, NULL, NULL, NULL),
    (41, 224, 223, NULL, NULL, NULL, NULL),
    (42, 226, 225, NULL, NULL, NULL, NULL),
    (43, 228, 227, NULL, NULL, NULL, NULL),
    (44, 230, 229, NULL, NULL, NULL, NULL),
    (45, 232, 231, NULL, NULL, NULL, NULL),
    (46, 234, 233, NULL, NULL, NULL, NULL),
    (47, 236, 235, NULL, NULL, NULL, NULL),
    (48, 238, 237, NULL, NULL, NULL, NULL),
    (49, 240, 239, NULL, NULL, NULL, NULL),
    (50, 242, 241, NULL, NULL, NULL, NULL),
    (51, 244, 243, NULL, NULL, NULL, NULL),
    (52, 246, 245, NULL, NULL, NULL, NULL),
    (53, 248, 247, NULL, NULL, NULL, NULL),
    (54, 250, 249, NULL, NULL, NULL, NULL),
    (55, 252, 251, NULL, NULL, NULL, NULL),
    (56, 254, 253, NULL, NULL, NULL, NULL),
    (57, 256, 255, NULL, NULL, NULL, NULL),
    (58, 258, 257, NULL, NULL, NULL, NULL),
    (59, 260, 259, NULL, NULL, NULL, NULL),
    (60, 48, 191, 245, 50, 250, 'D'),
    (61, 48, 193, 247, 50, 250, 'D'),
    (62, 47, 195, 197, 0, 2400, 'E'),
    (63, 52, 183, 215, 0, 2400, 'AB'),
    (64, 50, 179, 187, 0, 2400, 'AC'),
    (65, 50, 181, 189, 0, 2400, 'AC'),
    (66, 50, 207, 219, 0, 2400, 'AC'),
    (67, 50, 257, 223, 0, 2400, 'AC'),
    (68, 50, 259, 225, 0, 2400, 'AC'),
    (69, 50, 200, 227, 0, 2400, 'AC'),
    (70, 50, 203, 231, 0, 2400, 'AC'),
    (71, 50, 206, 233, 0, 2400, 'AC'),
    (72, 50, 249, 235, 0, 2400, 'AC'),
    (73, 50, 253, 239, 0, 2400, 'AC'),
    (74, 50, 255, 241, 0, 2400, 'AC'),
    (75, 52, 185, 217, 0, 2400, 'AB'),
    (76, 51, 201, 229, 0, 1600, 'AC'),
    (77, 51, 209, 221, 0, 1600, 'AC'),
    (78, 51, 251, 237, 0, 1600, 'AC'),
    (79, 48, 265, 267, 50, 250, 'D'),
    (80, 266, 265, NULL, NULL, NULL, NULL),
    (81, 268, 267, NULL, NULL, NULL, NULL)
ON CONFLICT (idmap) DO NOTHING;

DO $$
DECLARE
    fk_column text;
    fk_name text;
BEGIN
    FOREACH fk_column IN ARRAY ARRAY['pkb1', 'pkb2', 'rekid']
    LOOP
        fk_name := 'mappingrekd_' || fk_column || '_fkey';
        IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conrelid = 'public.mappingrekd'::regclass
              AND conname = fk_name
        ) THEN
            EXECUTE format(
                'ALTER TABLE public.mappingrekd ADD CONSTRAINT %I FOREIGN KEY (%I)
                 REFERENCES public.masterjnspendapatan (idjnsd) MATCH SIMPLE
                 ON UPDATE NO ACTION ON DELETE NO ACTION NOT VALID',
                fk_name,
                fk_column
            );
        END IF;
    END LOOP;
END;
$$;

ALTER TABLE public.mappingrekd OWNER TO postgres;

COMMIT;
