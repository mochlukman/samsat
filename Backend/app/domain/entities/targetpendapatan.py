from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Optional


@dataclass
class TargetPendapatan:
    idtargetd: Optional[int]
    idjnsd: int
    tahun: int
    targetnilai: Optional[Decimal] = None
    status: Optional[str] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None
