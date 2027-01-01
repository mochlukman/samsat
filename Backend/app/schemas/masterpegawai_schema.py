from datetime import datetime
from typing import Annotated, Optional

from pydantic import BaseModel, StringConstraints

NipValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^[0-9]{18}$"),
]


class MasterPegawaiCreate(BaseModel):
    idktp: Optional[int] = None
    nip: NipValue
    nik: Optional[str] = None
    nama: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)]
    idupt: int
    status: str
    jabatan: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    pangkat: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    golongan: Optional[str] = None
    uid: Annotated[str, StringConstraints(strip_whitespace=True, max_length=15)] | None = None
    telepon: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterPegawaiUpdate(BaseModel):
    idktp: Optional[int] = None
    nip: NipValue | None = None
    nik: Optional[str] = None
    nama: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    idupt: Optional[int] = None
    status: Optional[str] = None
    jabatan: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    pangkat: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    golongan: Optional[str] = None
    uid: Annotated[str, StringConstraints(strip_whitespace=True, max_length=15)] | None = None
    telepon: Optional[str] = None
    updated_by: Optional[str] = None


class MasterPegawaiResponse(BaseModel):
    idpegawai: int
    idktp: Optional[int]
    nip: str
    nik: Optional[str]
    nama: str
    idupt: int
    status: str
    jabatan: Optional[str]
    pangkat: Optional[str]
    golongan: Optional[str]
    uid: Optional[str]
    telepon: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterPegawaiPaginatedResponse(BaseModel):
    total: int
    items: list[MasterPegawaiResponse]
