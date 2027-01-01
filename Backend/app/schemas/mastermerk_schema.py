from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, StringConstraints

KdmerkValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^.{2}$"),
]
NmmerkValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30),
]


class MasterMerkCreate(BaseModel):
    kdmerk: KdmerkValue
    nmmerk: NmmerkValue
    keterangan: Optional[str] = None
    status: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterMerkUpdate(BaseModel):
    kdmerk: KdmerkValue | None = None
    nmmerk: NmmerkValue | None = None
    keterangan: Optional[str] = None
    status: Optional[str] = None
    updated_by: Optional[str] = None


class MasterMerkResponse(BaseModel):
    idmerk: int
    kdmerk: Optional[str]
    nmmerk: str
    keterangan: Optional[str]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterMerkPaginatedResponse(BaseModel):
    total: int
    items: List[MasterMerkResponse]
