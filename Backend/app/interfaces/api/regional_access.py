from fastapi import HTTPException


def region_for(user, field: str) -> int | None:
    """Only the central administrator may omit a territorial constraint."""
    if user.kdgroup.strip().lower() == "administrator":
        return None
    value = getattr(user, field, None)
    if not value or value < 1:
        raise HTTPException(403, "Wilayah akun belum ditentukan.")
    return value


def report_upt(user, requested: str) -> str:
    if user.kdgroup.strip().lower() in {"administrator", "bapenda"}:
        return requested
    own = str(region_for(user, "idupt"))
    if requested and requested != own:
        raise HTTPException(403, "Laporan hanya tersedia untuk UPT akun.")
    return own


def neighbourhood_area(user) -> int | None:
    if user.kdgroup.strip().lower() == "adminpol":
        return None
    return region_for(user, "idkabkota")


def report_area(user, requested: int | None, *, induk=False) -> int | None:
    """Only roles marked 'semua wilayah' may select an arbitrary district."""
    role = user.kdgroup.strip().lower()
    if role in {"administrator", "bapenda"} or (induk and role in {"polisi", "adminpol"}):
        return requested
    own = region_for(user, "idkabkota")
    if requested is not None and requested != own:
        raise HTTPException(403, "Laporan hanya tersedia untuk wilayah akun.")
    return own
