from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel


class TargetPendapatanCreate(BaseModel):
    idjnsd: int
    tahun: int
    targetnilai: Optional[Decimal] = None
    status: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class TargetPendapatanUpdate(BaseModel):
    idjnsd: Optional[int] = None
    tahun: Optional[int] = None
    targetnilai: Optional[Decimal] = None
    status: Optional[str] = None
    updated_by: Optional[str] = None


class TargetPendapatanResponse(BaseModel):
    idtargetd: int
    idjnsd: int
    tahun: int
    targetnilai: Optional[Decimal]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
