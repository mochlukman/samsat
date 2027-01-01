from datetime import datetime
from typing import Annotated, Optional

from pydantic import BaseModel, StringConstraints


class MasterTeksCreate(BaseModel):
    datateks: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
    status: str
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterTeksUpdate(BaseModel):
    datateks: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None = None
    status: Optional[str] = None
    updated_by: Optional[str] = None


class MasterTeksResponse(BaseModel):
    idteks: int
    datateks: str
    status: str
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
