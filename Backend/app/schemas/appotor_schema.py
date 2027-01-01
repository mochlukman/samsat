from datetime import datetime
from typing import Optional
from pydantic import BaseModel, field_validator
from app.schemas.approle_schema import AppRoleResponse
from app.core.normalization import normalize_kdgroup


class AppOtorCreate(BaseModel):
    kdgroup: str
    roleid: str
    ket: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    @field_validator("kdgroup")
    @classmethod
    def _normalize_kdgroup(cls, value: str) -> str:
        return normalize_kdgroup(value)


class AppOtorUpdate(BaseModel):
    ket: Optional[str] = None
    updated_by: Optional[str] = None


class AppOtorResponse(BaseModel):
    kdgroup: str
    roleid: str
    ket: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class AppOtorWithRoleResponse(BaseModel):
    kdgroup: str
    roleid: str
    ket: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]
    role: Optional[AppRoleResponse] = None

    class Config:
        from_attributes = True
