from datetime import datetime
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel


class JnsBobotCreate(BaseModel):
    bobot: Optional[Decimal] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class JnsBobotUpdate(BaseModel):
    bobot: Optional[Decimal] = None
    updated_by: Optional[str] = None


class JnsBobotResponse(BaseModel):
    bobotid: int
    bobot: Optional[Decimal]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
