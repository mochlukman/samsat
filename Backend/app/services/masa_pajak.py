from datetime import date
from typing import Any

from dateutil.relativedelta import relativedelta

from app.schemas.hitung_tarif_schema import MasaPajakDTO


def build_masa_pajak(
    wp: Any,
    year_count: int | None = None,
    calculation_date: date | None = None,
) -> MasaPajakDTO:
    today = calculation_date or date.today()

    awal_skp = wp.awalskp or today
    akhir_skp = wp.akhirskp or today
    masa_awal = akhir_skp

    if year_count is not None:
        if year_count < 1:
            raise ValueError("year_count must be at least 1")
        masa_akhir = masa_awal + relativedelta(years=year_count)
        actual_year_count = year_count
    else:
        minimum_akhir = masa_awal + relativedelta(years=1)
        current_year_akhir = masa_awal + relativedelta(year=today.year + 1)
        masa_akhir = max(minimum_akhir, current_year_akhir)
        actual_year_count = masa_akhir.year - masa_awal.year

    remaining_months = 0
    if masa_akhir.year == today.year + 1:
        remaining_months = relativedelta(masa_akhir, today).months

    periode_str = (
        f"{masa_awal.strftime('%d/%m/%Y')} "
        f"s/d {masa_akhir.strftime('%d/%m/%Y')}"
    )
    return MasaPajakDTO(
        awalskp=masa_awal,
        akhirskp=masa_akhir,
        yearcount=actual_year_count,
        periode=periode_str,
        remainingmonths=remaining_months,
    )