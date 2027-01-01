from datetime import date, datetime
from typing import Annotated, Optional

from pydantic import BaseModel, field_validator, StringConstraints


class HolidayRequest(BaseModel):
    @field_validator("tanggal", check_fields=False)
    @classmethod
    def weekday_only(cls, value):
        if value and value.weekday() >= 5:
            raise ValueError("Sabtu dan Minggu sudah merupakan hari libur.")
        return value


class MasterLiburCreate(HolidayRequest):
    idkabkota: int
    level: str
    tanggal: Optional[date] = None
    namalibur: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    keterangan: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterLiburUpdate(HolidayRequest):
    idkabkota: Optional[int] = None
    level: Optional[str] = None
    tanggal: Optional[date] = None
    namalibur: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    keterangan: Optional[str] = None
    updated_by: Optional[str] = None


class MasterLiburResponse(BaseModel):
    idlibur: int
    idkabkota: int
    level: str
    tanggal: Optional[date]
    namalibur: Optional[str]
    keterangan: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
