from datetime import datetime
from typing import Annotated, Optional

from pydantic import BaseModel, StringConstraints


class MasterBendaharaCreate(BaseModel):
    idpegawai: int
    idbank: int
    norek: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)]
    namarek: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)]
    jnsbend: str
    status: str
    jabatan: Optional[str] = None
    pangkat: Optional[str] = None
    uid: Optional[str] = None
    koordinator: Optional[int] = None
    idreknrc: Optional[int] = None
    telepon: Optional[str] = None
    ket: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterBendaharaUpdate(BaseModel):
    idpegawai: Optional[int] = None
    idbank: Optional[int] = None
    norek: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    namarek: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    jnsbend: Optional[str] = None
    status: Optional[str] = None
    jabatan: Optional[str] = None
    pangkat: Optional[str] = None
    uid: Optional[str] = None
    koordinator: Optional[int] = None
    idreknrc: Optional[int] = None
    telepon: Optional[str] = None
    ket: Optional[str] = None
    updated_by: Optional[str] = None


class MasterBendaharaResponse(BaseModel):
    idbend: int
    idpegawai: int
    idbank: int
    norek: str
    namarek: str
    jnsbend: str
    status: str
    jabatan: Optional[str]
    pangkat: Optional[str]
    uid: Optional[str]
    koordinator: Optional[int]
    idreknrc: Optional[int]
    telepon: Optional[str]
    ket: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterBendaharaPegawaiResponse(MasterBendaharaResponse):
    idupt: int
    pegawai_nip: str
    pegawai_nik: Optional[str]
    pegawai_nama: str
    pegawai_status: str
    pegawai_jabatan: Optional[str]
    pegawai_pangkat: Optional[str]
    pegawai_golongan: Optional[str]
    pegawai_uid: Optional[str]
    pegawai_telepon: Optional[str]


class MasterBendaharaPaginatedResponse(BaseModel):
    total: int
    items: list[MasterBendaharaResponse]


class BendaharaEmployee(BaseModel, from_attributes=True):
    idpegawai: int
    idupt: int
    nip: str
    nama: str
    status: str


class BendaharaLookup(BaseModel):
    can_edit: bool
    employees: list[BendaharaEmployee]
