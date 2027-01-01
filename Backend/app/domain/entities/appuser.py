from dataclasses import dataclass
from datetime import date, datetime
from typing import Optional, Protocol


def is_account_active(status: str | None, stage: str | None, expiry: date | None) -> bool:
    if isinstance(expiry, datetime):
        expiry = expiry.date()
    return (status or stage or "1") == "1" and (expiry is None or expiry >= date.today())


class AppUserRead(Protocol):
    idkabkota: Optional[int]
    userid: str
    kdtahap: str
    kdgroup: str
    idupt: Optional[int]
    pwd: Optional[str]
    idpeg: Optional[int]
    nik: Optional[str]
    nama: Optional[str]
    email: Optional[str]
    masaaktif: Optional[date]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]


@dataclass
class AppUser:
    userid: str
    kdtahap: Optional[str] = None
    kdgroup: Optional[str] = None
    idupt: Optional[int] = None
    pwd: Optional[str] = None
    idpeg: Optional[int] = None
    nik: Optional[str] = None
    nama: Optional[str] = None
    email: Optional[str] = None
    masaaktif: Optional[datetime] = None
    status: Optional[str] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None
