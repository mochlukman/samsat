from datetime import date

from fastapi import HTTPException, Query


def periode_induk(
    p_thn: int | None = Query(None, ge=1, le=9998),
    p_bln: int = Query(0, ge=0, le=12),
) -> tuple[date | None, date | None]:
    """Batas akhir eksklusif. Bulan 0 mencakup satu tahun penuh."""
    if p_thn is None:
        if p_bln:
            raise HTTPException(422, "Tahun wajib diisi jika bulan dipilih")
        return None, None
    mulai = date(p_thn, p_bln or 1, 1)
    sampai = date(p_thn + 1, 1, 1) if p_bln in (0, 12) else date(p_thn, p_bln + 1, 1)
    return mulai, sampai
