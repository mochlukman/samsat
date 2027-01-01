from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Optional


@dataclass(frozen=True)
class ComponentTariff:
    idtarif: int
    amount: Decimal


@dataclass
class MasterTarif:
    idtarif: Optional[int]
    kdjnstarif: str
    namatarif: Optional[str] = None
    nilaitarif: Optional[Decimal] = None
    status: Optional[str] = None
    idmerk: Optional[int] = None
    tipe: Optional[str] = None
    thnbuat: Optional[int] = None
    bobot: Optional[Decimal] = None
    nilaijual: Optional[Decimal] = None
    kodebbm: Optional[str] = None
    cylinder: Optional[int] = None
    golbs: Optional[str] = None
    golum: Optional[str] = None
    kdumum: Optional[str] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None
