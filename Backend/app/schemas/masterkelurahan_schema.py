from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, StringConstraints

KdkelurahanValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^(?:[0-9]{2}\.[0-9]{2}\.)?[0-9]{2}\.?$"),
]


class MasterKelurahanCreate(BaseModel):
    idkecamatan: int
    nmkelurahan: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)]
    alamat: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
    telepon: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)]
    status: str
    kdkelurahan: KdkelurahanValue
    kodepos: Annotated[str, StringConstraints(strip_whitespace=True, max_length=6)] | None = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterKelurahanUpdate(BaseModel):
    idkecamatan: Optional[int] = None
    nmkelurahan: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    alamat: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    telepon: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    status: Optional[str] = None
    kdkelurahan: KdkelurahanValue | None = None
    kodepos: Annotated[str, StringConstraints(strip_whitespace=True, max_length=6)] | None = None
    updated_by: Optional[str] = None


class MasterKelurahanResponse(BaseModel):
    idkelurahan: int
    idkecamatan: int
    nmkelurahan: str
    alamat: Optional[str]
    telepon: Optional[str]
    status: str
    kdkelurahan: Optional[str]
    kodepos: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterKelurahanPaginatedResponse(BaseModel):
    total: int
    items: List[MasterKelurahanResponse]
