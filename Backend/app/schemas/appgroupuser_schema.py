from datetime import datetime
from typing import Optional
from pydantic import BaseModel, field_validator
from app.core.normalization import normalize_kdgroup


class AppGroupUserCreate(BaseModel):
    kdgroup: str
    nmgroup: str
    ket: Optional[str] = None
    stinsert: Optional[str] = None
    stupdate: Optional[str] = None
    stdelete: Optional[str] = None
    stview: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    @field_validator("kdgroup")
    @classmethod
    def _normalize_kdgroup(cls, value: str) -> str:
        return normalize_kdgroup(value)


class AppGroupUserUpdate(BaseModel):
    nmgroup: Optional[str] = None
    ket: Optional[str] = None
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
