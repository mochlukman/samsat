from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, StringConstraints

KdkecamatanValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^[0-9]{2}\.?[0-9]{2}\.?$"),
]


class MasterKecamatanCreate(BaseModel):
    idkabkota: int
    nmkecamatan: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)]
    alamat: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
    telepon: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)]
    status: str
    kdkecamatan: KdkecamatanValue
    fax: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterKecamatanUpdate(BaseModel):
    idkabkota: Optional[int] = None
    nmkecamatan: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    alamat: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    telepon: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    status: Optional[str] = None
    kdkecamatan: KdkecamatanValue | None = None
    fax: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    updated_by: Optional[str] = None


class MasterKecamatanResponse(BaseModel):
    idkecamatan: int
    idkabkota: int
    nmkecamatan: str
    alamat: Optional[str]
    telepon: Optional[str]
    status: str
    kdkecamatan: Optional[str]
    fax: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterKecamatanPaginatedResponse(BaseModel):
    total: int
    items: List[MasterKecamatanResponse]
