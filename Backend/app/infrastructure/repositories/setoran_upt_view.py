from sqlalchemy import BigInteger, Date, Numeric, String, column, table


SETORAN_UPT = table(
    "vw_setoranupt",
    column("headerid", BigInteger),
    column("nosts", String),
    column("tglsetoran", Date),
    column("uptid", BigInteger),
    column("upt", String),
    column("singkatupt", String),
    column("penyetor", String),
    column("keterangan", String),
    column("bendaharaid", BigInteger),
    column("jmlsetoran", Numeric),
    column("kodesb", String),
    schema="public",
)
