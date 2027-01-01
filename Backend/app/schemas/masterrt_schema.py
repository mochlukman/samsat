from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, StringConstraints

KdrtValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=3),
]


class MasterRtCreate(BaseModel):
    idrw: int
    status: str
    kdrt: KdrtValue
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterRtUpdate(BaseModel):
    idrw: Optional[int] = None
    status: Optional[str] = None
    kdrt: KdrtValue | None = None
    updated_by: Optional[str] = None


class MasterRtResponse(BaseModel):
    idrt: int
    idrw: int
    status: str
    kdrt: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterRtPaginatedResponse(BaseModel):
    total: int
    items: List[MasterRtResponse]
