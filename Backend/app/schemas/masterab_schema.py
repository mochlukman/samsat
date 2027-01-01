from datetime import date, datetime
from typing import Annotated, Optional

from pydantic import BaseModel, PositiveInt, model_validator, StringConstraints

NonBlank = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
NoktpValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^[0-9]{16}$"),
]


class EquipmentRequest(BaseModel):
    @model_validator(mode="after")
    def check_equipment(self):
        if self.nomorab in {"-", "."} or self.namabadan in {"-", "."}:
            raise ValueError("Nomor alat dan nama pemilik wajib diisi.")
        if self.tglfaktur and self.tglfaktur > date.today():
            raise ValueError("Tanggal faktur tidak boleh melebihi hari ini.")
        if self.tglfaktur and self.tgldaftar and self.tglfaktur > self.tgldaftar:
            raise ValueError("Tanggal faktur tidak boleh melebihi tanggal daftar.")
        return self


class MasterAbCreate(EquipmentRequest):
    nomorab: NonBlank
    namabadan: NonBlank
    insidentil: str
    kdplat: str
    alamat: Optional[str] = None
    idkabkokta: Optional[int] = None
    idkecamatan: PositiveInt
    idkelurahan: PositiveInt
    idrw: Optional[int] = None
    idrt: Optional[int] = None
    telepon: Optional[str] = None
    fax: Optional[str] = None
    idktp: Optional[int] = None
    noktp: NoktpValue
    pekerjaan: Optional[str] = None
    tgldaftar: Optional[date] = None
    tglfaktur: Optional[date] = None
    jnskendid: NonBlank | None = None
    idmerk: PositiveInt | None = None
    merk: Optional[str] = None
    tipe: Optional[str] = None
    tahunbuat: PositiveInt | None = None
    kodebbm: NonBlank | None = None
    bbm: Optional[str] = None
    cylinder: Optional[int] = None
    norangka: NonBlank | None = None
    nomesin: NonBlank | None = None
    nobpkb: Optional[str] = None
    kdmilik: NonBlank | None = None
    kdguna: NonBlank | None = None
    kendke: PositiveInt | None = None
    warna: NonBlank | None = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterAbUpdate(EquipmentRequest):
    nomorab: NonBlank | None = None
    namabadan: NonBlank | None = None
    insidentil: Optional[str] = None
    kdplat: Optional[str] = None
    alamat: Optional[str] = None
    idkabkokta: Optional[int] = None
    idkecamatan: PositiveInt | None = None
    idkelurahan: PositiveInt | None = None
    idrw: Optional[int] = None
    idrt: Optional[int] = None
    telepon: Optional[str] = None
    fax: Optional[str] = None
    idktp: Optional[int] = None
    noktp: NoktpValue | None = None
    pekerjaan: Optional[str] = None
    tgldaftar: Optional[date] = None
    tglfaktur: Optional[date] = None
    jnskendid: NonBlank | None = None
    idmerk: PositiveInt | None = None
    merk: Optional[str] = None
    tipe: Optional[str] = None
    tahunbuat: PositiveInt | None = None
    kodebbm: NonBlank | None = None
    bbm: Optional[str] = None
    cylinder: Optional[int] = None
    norangka: NonBlank | None = None
    nomesin: NonBlank | None = None
    nobpkb: Optional[str] = None
    kdmilik: NonBlank | None = None
    kdguna: NonBlank | None = None
    kendke: PositiveInt | None = None
    warna: NonBlank | None = None
    updated_by: Optional[str] = None


class MasterAbResponse(BaseModel):
    idab: int
    nomorab: str
    namabadan: str
    insidentil: str
    kdplat: str
    alamat: Optional[str]
    idkabkokta: Optional[int]
    idkecamatan: Optional[int]
    idkelurahan: Optional[int]
    idrw: Optional[int]
    idrt: Optional[int]
    telepon: Optional[str]
    fax: Optional[str]
    idktp: Optional[int]
    noktp: Optional[str]
    pekerjaan: Optional[str]
    tgldaftar: Optional[date]
    tglfaktur: Optional[date]
    jnskendid: Optional[str]
    idmerk: Optional[int]
    merk: Optional[str]
    tipe: Optional[str]
    tahunbuat: Optional[int]
    kodebbm: Optional[str]
    bbm: Optional[str]
    cylinder: Optional[int]
    norangka: Optional[str]
    nomesin: Optional[str]
    nobpkb: Optional[str]
    kdmilik: Optional[str]
    kdguna: Optional[str]
    kendke: Optional[int]
    warna: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
