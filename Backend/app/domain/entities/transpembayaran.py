from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Optional


@dataclass
class TransPembayaran:
    idbayar: Optional[int]
    nokohir: str
    nourut: int
    idkohir: int
    tglbayar: datetime
    jmlbayar: Decimal
    jmlbayardenda: Decimal
    transaksi: str
    nosspd: str
    namapenyetor: str
    keterangan: str
    idbend: int
    ssrdupt: Optional[str] = None
    sts: Optional[str] = None
    stsdenda: Optional[str] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None

