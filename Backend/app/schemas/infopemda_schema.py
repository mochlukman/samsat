from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel


class InfoPemdaCreate(BaseModel):
    pemdaid: str
    nomor: int
    namaparam: str
    paramvalue: Optional[str] = None
    paramnumvalue: Optional[Decimal] = None
    unit: Optional[str] = None
    isvisible: Optional[str] = None
    isupdateable: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class InfoPemdaUpdate(BaseModel):
    nomor: Optional[int] = None
    namaparam: Optional[str] = None
    paramvalue: Optional[str] = None
    paramnumvalue: Optional[Decimal] = None
    unit: Optional[str] = None
    isvisible: Optional[str] = None
    isupdateable: Optional[str] = None
    updated_by: Optional[str] = None


class InfoPemdaResponse(BaseModel):
    pemdaid: str
    nomor: int
    namaparam: str
    paramvalue: Optional[str]
    paramnumvalue: Optional[Decimal]
    unit: Optional[str]
    isvisible: Optional[str]
    isupdateable: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
