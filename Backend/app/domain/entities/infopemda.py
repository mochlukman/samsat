from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Optional


@dataclass
class InfoPemda:
    pemdaid: str
    nomor: int
    namaparam: str
    paramvalue: Optional[str] = None
    paramnumvalue: Optional[Decimal] = None
    unit: Optional[str] = None
    isvisible: Optional[str] = None
    isupdateable: Optional[str] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None
