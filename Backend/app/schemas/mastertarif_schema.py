from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel


class MasterTarifCreate(BaseModel):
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
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterTarifUpdate(BaseModel):
    kdjnstarif: Optional[str] = None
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
    updated_by: Optional[str] = None


class MasterTarifResponse(BaseModel):
    idtarif: int
    kdjnstarif: str
    namatarif: Optional[str]
    nilaitarif: Optional[Decimal]
    status: Optional[str]
    idmerk: Optional[int]
    tipe: Optional[str]
    thnbuat: Optional[int]
    bobot: Optional[Decimal]
    nilaijual: Optional[Decimal]
    kodebbm: Optional[str]
    cylinder: Optional[int]
    golbs: Optional[str]
    golum: Optional[str]
    kdumum: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterTarifPaginatedResponse(BaseModel):
    total: int
    items: List[MasterTarifResponse]
