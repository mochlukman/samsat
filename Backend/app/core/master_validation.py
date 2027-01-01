"""Cross-field checks shared by request validation and merged record updates."""
from datetime import date
from decimal import ROUND_HALF_EVEN, localcontext


def check_tariff(record, *, vehicle=False):
    if record.thnbuat is not None and not 1 <= record.thnbuat <= date.today().year:
        raise ValueError("Tahun kendaraan tidak valid atau melebihi tahun ini.")
    if not vehicle:
        return
    for key in ("namatarif", "thnbuat", "cylinder", "kodebbm", "golbs", "golum"):
        if not str(getattr(record, key) or "").strip():
            raise ValueError(f"Data tarif kendaraan belum lengkap ({key}).")
    if any(v is None or v <= 0 for v in (record.nilaijual, record.nilaitarif, record.bobot)):
        raise ValueError("Nilai jual, tarif dan bobot harus lebih dari nol.")
    # eutil.TRound uses .NET midpoint-to-even rounding, stround=1.
    with localcontext() as ctx:
        ctx.prec = 40
        expected = (record.nilaijual * record.bobot).to_integral_value(rounding=ROUND_HALF_EVEN)
    if record.nilaitarif != expected:
        raise ValueError("Tarif harus sesuai hasil perkalian nilai jual dan bobot.")
