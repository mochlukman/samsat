from app.schemas.password import NewPassword
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator
from app.core.normalization import normalize_kdgroup, normalize_kdgroup_optional


class AppUserCreate(BaseModel):
    userid: str
    kdtahap: str
    kdgroup: str
    idupt: Optional[int] = None
    pwd: NewPassword
    idpeg: Optional[int] = None
    nik: Optional[str] = None
    nama: Optional[str] = None
    email: Optional[str] = None
    masaaktif: Optional[datetime] = None
    status: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    @field_validator("kdgroup")
    @classmethod
    def _normalize_kdgroup(cls, value: str) -> str:
        return normalize_kdgroup(value)


class AppUserUpdate(BaseModel):
    idupt: Optional[int] = None
    kdtahap: Optional[str] = None
    pwd: NewPassword | None = None
    idpeg: Optional[int] = None
    kdgroup: Optional[str] = None
    nik: Optional[str] = None
    nama: Optional[str] = None
    email: Optional[str] = None
    masaaktif: Optional[datetime] = None
    status: Optional[str] = None
    updated_by: Optional[str] = None

    @field_validator("kdgroup")
    @classmethod
    def _normalize_kdgroup(cls, value: str | None) -> str | None:
        return normalize_kdgroup_optional(value)


class AppUserResponse(BaseModel):
    userid: str
    idupt: Optional[int]
    nmkabkota: Optional[str] = None
    kdtahap: str
    idpeg: Optional[int]
    pegawai_nama: Optional[str] = None
    kdgroup: str
    nik: Optional[str]
    nama: Optional[str]
    email: Optional[str]
    masaaktif: Optional[datetime]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class AppUserLoginRequest(BaseModel):
    userid: str = Field(min_length=1, max_length=100)
    pwd: str = Field(min_length=1, max_length=256)


class AppUserValidateRequest(BaseModel):
    userid: str


class AppUserLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    userid: str
    nama: Optional[str] = None


class AppUserMeResponse(BaseModel):
    userid: str
    idupt: Optional[int]
    nmkabkota: Optional[str] = None
    kdtahap: str
    idpeg: Optional[int]
    pegawai_nama: Optional[str] = None
    kdgroup: str
    nik: Optional[str]
    nama: Optional[str]
    email: Optional[str]
    masaaktif: Optional[datetime]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]
    idkabkota: Optional[int]

    class Config:
        from_attributes = True
