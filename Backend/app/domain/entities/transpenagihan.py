from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Optional


@dataclass
class TransPenagihan:
    idpenagihan: int
    idhistory: int
    idwp: int
    nourut: int
    masaawal: datetime
    masaakhir: datetime
    tglteguran: datetime
    dateupd: datetime
    pokokpkb: Optional[Decimal] = None
    pokokbbn: Optional[Decimal] = None
    pokokswd: Optional[Decimal] = None
    dendapkb: Optional[Decimal] = None
    dendabbn: Optional[Decimal] = None
    dendaswd: Optional[Decimal] = None
    penandatangan: Optional[str] = None
    petugas: Optional[str] = None
    userupd: Optional[str] = None
    status: Optional[str] = None
    dateupdsurat: Optional[datetime] = None
    tglreward: Optional[str] = None
    dokumen: Optional[bytes] = None
    ekstensi: Optional[str] = None
    tglstatus: Optional[datetime] = None
    tglpaid: Optional[datetime] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None