from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, StringConstraints

KdrwValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=3),
]


class MasterRwCreate(BaseModel):
    idkelurahan: int
    alamat: str
    status: str
    kdrw: KdrwValue
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterRwUpdate(BaseModel):
    idkelurahan: Optional[int] = None
    alamat: Optional[str] = None
    status: Optional[str] = None
    kdrw: KdrwValue | None = None
    updated_by: Optional[str] = None


class MasterRwResponse(BaseModel):
    idrw: int
    idkelurahan: int
    alamat: Optional[str]
    status: str
    kdrw: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterRwPaginatedResponse(BaseModel):
    total: int
    items: List["MasterRwDropdownItem"]


class MasterRwDropdownItem(BaseModel):
    idrw: int
    kdrw: Optional[str] = None
    label: str
    value: str
