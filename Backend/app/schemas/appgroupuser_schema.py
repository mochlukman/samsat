from datetime import datetime
from typing import Annotated, Optional
from pydantic import BaseModel, StringConstraints, field_validator
from app.core.normalization import normalize_kdgroup

KdgroupValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^(?:.{1,10}|administrator|pendaftaran)$"),
]
NmgroupValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30),
]


class AppGroupUserCreate(BaseModel):
    kdgroup: KdgroupValue
    nmgroup: NmgroupValue
    ket: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    stinsert: Optional[str] = None
    stupdate: Optional[str] = None
    stdelete: Optional[str] = None
    stview: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    @field_validator("kdgroup", mode="before")
    @classmethod
    def _normalize_kdgroup(cls, value: str) -> str:
        return normalize_kdgroup(value) if isinstance(value, str) else value


class AppGroupUserUpdate(BaseModel):
    nmgroup: NmgroupValue | None = None
    ket: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    stinsert: Optional[str] = None
    stupdate: Optional[str] = None
    stdelete: Optional[str] = None
    stview: Optional[str] = None
    updated_by: Optional[str] = None


class AppGroupUserResponse(BaseModel):
    kdgroup: str
    nmgroup: str
    ket: Optional[str]
    stinsert: Optional[str]
    stupdate: Optional[str]
    stdelete: Optional[str]
    stview: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
