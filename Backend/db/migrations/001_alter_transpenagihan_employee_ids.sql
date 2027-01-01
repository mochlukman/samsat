ALTER TABLE public.transpenagihan
    ALTER COLUMN penandatangan TYPE character varying(20),
    ALTER COLUMN petugas TYPE character varying(20),
    ALTER COLUMN userupd TYPE character varying(50);

CREATE SEQUENCE IF NOT EXISTS public.transpenagihan_idpenagihan_seq;

SELECT setval(
    'public.transpenagihan_idpenagihan_seq',
    COALESCE(MAX(idpenagihan), 1),
    COALESCE(MAX(idpenagihan), 0) > 0
)
FROM public.transpenagihan;

ALTER TABLE public.transpenagihan
    ALTER COLUMN idpenagihan SET DEFAULT
        nextval('public.transpenagihan_idpenagihan_seq'::regclass);