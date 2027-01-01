from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field, computed_field, field_validator


def validate_owner_name(value: Optional[str]) -> Optional[str]:
    if value is None:
        return value
    trimmed = value.strip()
    if trimmed and trimmed not in {"-", "."}:
        return trimmed
    raise ValueError("Nama pemilik wajib diisi.")


def validate_owner_nik(value: Optional[str]) -> Optional[str]:
    if value is None:
        return value
    trimmed = value.strip()
    if not trimmed:
        return None
    if len(trimmed) != 16 or not trimmed.isascii() or not trimmed.isdigit():
        raise ValueError("NIK pemilik harus tepat 16 digit angka.")
    return trimmed


class MasterWpCreate(BaseModel):
    objekbadanno: str
    namabadan: str
    insidentil: str
    nopollama: Optional[str] = None
    kdplat: str
    idgroupusaha: Optional[str] = None
    kodepolisi: Optional[str] = None
    kodelokasi: Optional[str] = None
    idbadan: Optional[int] = None
    idklasifikasi: Optional[str] = None
    idlokasi: Optional[str] = None
    alamat: Optional[str] = None
    idkabkokta: Optional[int] = None
    idkecamatan: Optional[int] = None
    idkelurahan: Optional[int] = None
    idrw: Optional[int] = None
    idrt: Optional[int] = None
    telepon: Optional[str] = None
    fax: Optional[str] = None
    namapemilik: Optional[str] = None
    idktp: Optional[int] = None
    pekerjaan: Optional[str] = None
    tgldaftar: Optional[date] = None
    tglsah: Optional[date] = None
    stblokir: Optional[str] = None
    keteblokir: Optional[str] = None
    tglblokir: Optional[date] = None
    tglhapus: Optional[date] = None
    groupblokir: Optional[str] = None
    lastskp: Optional[str] = None
    idjnsd: Optional[int] = None
    jnskendid: Optional[str] = None
    modelid: Optional[str] = None
    idmerk: Optional[int] = None
    merk: Optional[str] = None
    tipe: Optional[str] = None
    tahunbuat: Optional[int] = None
    kodebbm: Optional[str] = None
    bbm: Optional[str] = None
    cylinder: Optional[int] = None
    norangka: Optional[str] = None
    nomesin: Optional[str] = None
    nobpkb: Optional[str] = None
    kdmilik: Optional[str] = None
    kdguna: Optional[str] = None
    kendke: int
    warna: Optional[str] = None
    nostnkb: Optional[str] = None
    daftarstnk: Optional[str] = None
    tglcetakstnk: Optional[date] = None
    tglstnk: Optional[date] = None
    sdstnk: Optional[date] = None
    tglskp: Optional[date] = None
    awalskp: Optional[date] = None
    akhirskp: Optional[date] = None
    tglmutasi: Optional[date] = None
    tgljualbeli: Optional[date] = None
    nodaftar: Optional[str] = None
    nosah1: Optional[str] = None
    tglsah1: Optional[date] = None
    nosah2: Optional[str] = None
    tglsah2: Optional[date] = None
    nosah3: Optional[str] = None
    tglsah3: Optional[date] = None
    nosah4: Optional[str] = None
    tglsah4: Optional[date] = None
    laporjual: Optional[date] = None
    nikpemilik: Optional[str] = None
    notelppemilik: Optional[str] = None
    putih: Optional[str] = None
    status: Optional[str] = None
    statint: Optional[str] = None
    tglvaliduptin: Optional[date] = None
    validinbyupt: Optional[str] = None
    tglvalidpolin: Optional[date] = None
    validinbypol: Optional[str] = None
    tglvaliduptout: Optional[date] = None
    validoutbyupt: Optional[str] = None
    tglvalidpolout: Optional[date] = None
    validoutbypol: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    _validate_namapemilik = field_validator("namapemilik", mode="before")(validate_owner_name)
    _validate_nikpemilik = field_validator("nikpemilik", mode="before")(validate_owner_nik)


class MasterWpUpdate(BaseModel):
    perubahan: str | None = Field(None, pattern=r"^[0-9]{2}$")
    idkabkotaall: int | None = None
    objekbadanno: Optional[str] = None
    namabadan: Optional[str] = None
    insidentil: Optional[str] = None
    nopollama: Optional[str] = None
    kdplat: Optional[str] = None
    idgroupusaha: Optional[str] = None
    kodepolisi: Optional[str] = None
    kodelokasi: Optional[str] = None
    idbadan: Optional[int] = None
    idklasifikasi: Optional[str] = None
    idlokasi: Optional[str] = None
    alamat: Optional[str] = None
    idkabkokta: Optional[int] = None
    idkecamatan: Optional[int] = None
    idkelurahan: Optional[int] = None
    idrw: Optional[int] = None
    idrt: Optional[int] = None
    telepon: Optional[str] = None
    fax: Optional[str] = None
    namapemilik: Optional[str] = None
    idktp: Optional[int] = None
    pekerjaan: Optional[str] = None
    tgldaftar: Optional[date] = None
    tglsah: Optional[date] = None
    stblokir: Optional[str] = None
    keteblokir: Optional[str] = None
    tglblokir: Optional[date] = None
    tglhapus: Optional[date] = None
    groupblokir: Optional[str] = None
    lastskp: Optional[str] = None
    idjnsd: Optional[int] = None
    jnskendid: Optional[str] = None
    modelid: Optional[str] = None
    idmerk: Optional[int] = None
    merk: Optional[str] = None
    tipe: Optional[str] = None
    tahunbuat: Optional[int] = None
    kodebbm: Optional[str] = None
    bbm: Optional[str] = None
    cylinder: Optional[int] = None
    norangka: Optional[str] = None
    nomesin: Optional[str] = None
    nobpkb: Optional[str] = None
    kdmilik: Optional[str] = None
    kdguna: Optional[str] = None
    kendke: Optional[int] = None
    warna: Optional[str] = None
    nostnkb: Optional[str] = None
    daftarstnk: Optional[str] = None
    tglcetakstnk: Optional[date] = None
    tglstnk: Optional[date] = None
    sdstnk: Optional[date] = None
    tglskp: Optional[date] = None
    awalskp: Optional[date] = None
    akhirskp: Optional[date] = None
    tglmutasi: Optional[date] = None
    tgljualbeli: Optional[date] = None
    nodaftar: Optional[str] = None
    nosah1: Optional[str] = None
    tglsah1: Optional[date] = None
    nosah2: Optional[str] = None
    tglsah2: Optional[date] = None
    nosah3: Optional[str] = None
    tglsah3: Optional[date] = None
    nosah4: Optional[str] = None
    tglsah4: Optional[date] = None
    laporjual: Optional[date] = None
    nikpemilik: Optional[str] = None
    notelppemilik: Optional[str] = None
    putih: Optional[str] = None
    status: Optional[str] = None
    statint: Optional[str] = None
    tglvaliduptin: Optional[date] = None
    validinbyupt: Optional[str] = None
    tglvalidpolin: Optional[date] = None
    validinbypol: Optional[str] = None
    tglvaliduptout: Optional[date] = None
    validoutbyupt: Optional[str] = None
    tglvalidpolout: Optional[date] = None
    validoutbypol: Optional[str] = None
    updated_by: Optional[str] = None

    _validate_namapemilik = field_validator("namapemilik", mode="before")(validate_owner_name)
    _validate_nikpemilik = field_validator("nikpemilik", mode="before")(validate_owner_nik)


class MasterWpResponse(BaseModel):
    idkabkotaall: int | None = None
    idwp: int
    objekbadanno: str
    namabadan: str
    idgroupusaha: Optional[str]
    kodepolisi: Optional[str]
    kodelokasi: Optional[str]
    idbadan: Optional[int]
    idklasifikasi: Optional[str]
    idlokasi: Optional[str]
    alamat: Optional[str]
    idkabkokta: Optional[int]
    nmkabkota: Optional[str] = None
    jnskend: Optional[str] = None
    plat: Optional[str] = None
    idkecamatan: Optional[int]
    nmkecamatan: Optional[str] = None
    idkelurahan: Optional[int]
    nmkelurahan: Optional[str] = None
    idrw: Optional[int]
    idrt: Optional[int]
    telepon: Optional[str]
    fax: Optional[str]
    namapemilik: Optional[str]
    idktp: Optional[int]
    nik: Optional[str] = None
    pekerjaan: Optional[str]
    tgldaftar: Optional[date]
    tglsah: Optional[date]
    stblokir: Optional[str]
    keteblokir: Optional[str]
    tglblokir: Optional[date]
    tglhapus: Optional[date]
    groupblokir: Optional[str]
    insidentil: Optional[str]
    nopollama: Optional[str] = None
    lastskp: Optional[str]
    idjnsd: Optional[int] = None
    jnskendid: Optional[str]
    modelid: Optional[str] = None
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
    kdplat: str
    nostnkb: Optional[str]
    daftarstnk: Optional[str]
    tglcetakstnk: Optional[date]
    tglstnk: Optional[date]
    sdstnk: Optional[date]
    tglskp: Optional[date]
    awalskp: Optional[date]
    akhirskp: Optional[date]
    tglmutasi: Optional[date]
    tgljualbeli: Optional[date]
    nodaftar: Optional[str]
    nosah1: Optional[str]
    tglsah1: Optional[date]
    nosah2: Optional[str]
    tglsah2: Optional[date]
    nosah3: Optional[str]
    tglsah3: Optional[date]
    nosah4: Optional[str]
    tglsah4: Optional[date]
    laporjual: Optional[date]
    nikpemilik: Optional[str]
    notelppemilik: Optional[str]
    putih: Optional[str]
    status: Optional[str]
    statint: Optional[str]
    tglvaliduptin: Optional[date]
    validinbyupt: Optional[str]
    tglvalidpolin: Optional[date]
    validinbypol: Optional[str]
    tglvaliduptout: Optional[date]
    validoutbyupt: Optional[str]
    tglvalidpolout: Optional[date]
    validoutbypol: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterWpMutasiKeluarResponse(MasterWpResponse):
    dateupdhist: datetime = Field(default_factory=lambda: datetime.now().astimezone())

    @computed_field
    @property
    def mutasi(self) -> str:
        return self.idklasifikasi or "X"

    @computed_field
    @property
    def blokirby(self) -> str:
        if self.groupblokir is None:
            return "-"
        return "UPTD" if self.groupblokir == "UPT" else "Polisi"


class MasterWpMutasiMasukListResponse(MasterWpResponse):
    idwpdata: int
    parentid: int | None
    koderekening: str | None
    dateupdhist: datetime = Field(default_factory=lambda: datetime.now().astimezone())

    @computed_field
    @property
    def mutasi(self) -> str | None:
        return "X" if self.idklasifikasi == "" else self.idklasifikasi

    @computed_field
    @property
    def blokirby(self) -> str:
        if self.groupblokir is None:
            return "-"
        return "UPTD" if self.groupblokir == "UPT" else "Polisi"


class MasterWpMutasiKeluarDetail(MasterWpMutasiKeluarResponse):
    mutasi_restriction: str | None
    external_mutasi_restriction: str | None
    idwpdata: int
    cekdata: int | None
    parentid: int | None
    pk: str | None
    blokiroleh: str
    tid: str
    kendid: str
    golongan: str
    viewgol: str


class MasterWpMutasiMasukDetail(MasterWpMutasiKeluarDetail):
    external_mutasi_restriction: str | None = None
    can_cancel: bool


class MasterWpPaginatedResponse(BaseModel):
    total: int
    page: int
    limit: int
    data: list[MasterWpResponse]


class MasterWpMutasiMasukPaginatedResponse(BaseModel):
    total: int
    page: int
    limit: int
    data: list[MasterWpMutasiMasukListResponse]


class MasterWpMutasiMasukResponse(BaseModel):
    idwp: Optional[int] = None
    objekbadanno: Optional[str] = None
    namabadan: Optional[str] = None
    idgroupusaha: Optional[str] = None
    kodepolisi: Optional[str] = None
    kodelokasi: Optional[str] = None
    idbadan: Optional[int] = None
    idklasifikasi: Optional[str] = None
    idlokasi: Optional[str] = None
    alamat: Optional[str] = None
    idkabkokta: Optional[int] = None
    nmkabkota: Optional[str] = None
    kabupaten_kota: Optional[str] = None
    idkecamatan: Optional[int] = None
    nmkecamatan: Optional[str] = None
    idkelurahan: Optional[int] = None
    nmkelurahan: Optional[str] = None
    idrw: Optional[int] = None
    idrt: Optional[int] = None
    telepon: Optional[str] = None
    fax: Optional[str] = None
    namapemilik: Optional[str] = None
    idktp: Optional[int] = None
    pekerjaan: Optional[str] = None
    tgldaftar: Optional[date] = None
    tglsah: Optional[date] = None
    stblokir: Optional[str] = None
    keteblokir: Optional[str] = None
    tglblokir: Optional[date] = None
    tglhapus: Optional[date] = None
    groupblokir: Optional[str] = None
    insidentil: Optional[str] = None
    nopollama: Optional[str] = None
    lastskp: Optional[str] = None
    idjnsd: Optional[int] = None
    jnskendid: Optional[str] = None
    modelid: Optional[str] = None
    idmerk: Optional[int] = None
    merk: Optional[str] = None
    tipe: Optional[str] = None
    tahunbuat: Optional[int] = None
    kodebbm: Optional[str] = None
    bbm: Optional[str] = None
    cylinder: Optional[int] = None
    norangka: Optional[str] = None
    nomesin: Optional[str] = None
    nobpkb: Optional[str] = None
    kdmilik: Optional[str] = None
    kdguna: Optional[str] = None
    kendke: Optional[int] = None
    warna: Optional[str] = None
    kdplat: Optional[str] = None
    nostnkb: Optional[str] = None
    daftarstnk: Optional[str] = None
    tglcetakstnk: Optional[date] = None
    tglstnk: Optional[date] = None
    sdstnk: Optional[date] = None
    tglskp: Optional[date] = None
    awalskp: Optional[date] = None
    akhirskp: Optional[date] = None
    tglmutasi: Optional[date] = None
    tgljualbeli: Optional[date] = None
    nodaftar: Optional[str] = None
    nosah1: Optional[str] = None
    tglsah1: Optional[date] = None
    nosah2: Optional[str] = None
    tglsah2: Optional[date] = None
    nosah3: Optional[str] = None
    tglsah3: Optional[date] = None
    nosah4: Optional[str] = None
    tglsah4: Optional[date] = None
    laporjual: Optional[date] = None
    nikpemilik: Optional[str] = None
    notelppemilik: Optional[str] = None
    putih: Optional[str] = None
    status: Optional[str] = None
    statint: Optional[str] = None
    tglvaliduptin: Optional[date] = None
    validinbyupt: Optional[str] = None
    tglvalidpolin: Optional[date] = None
    validinbypol: Optional[str] = None
    tglvaliduptout: Optional[date] = None
    validoutbyupt: Optional[str] = None
    tglvalidpolout: Optional[date] = None
    validoutbypol: Optional[str] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None

    class Config:
        from_attributes = True


class MutasiKeluarDestination(BaseModel):
    idkabkota: int | None = None
    idkabkotaall: int | None = None
    luar_provinsi: bool
    nmkabkota: str
    nmprovinsi: str


class MasterWpMutasiKeluarValidasiRequest(BaseModel):
    idkabkotaall: int | None = None
    namapemilik: str | None = None
    alamat: str | None = None
    objekbadanno: str
    tglvalidasi: date
    idkabkota: int | None = None
    idkecamatan: int | None = None
    idkelurahan: int | None = None


class MasterWpMutasiMasukValidasiRequest(BaseModel):
    objekbadanno: str
    tglvalidasi: date


class MasterWpMutasiMasukCancelRequest(BaseModel):
    idwp: int
    objekbadanno: str


class VehicleBlock(BaseModel):
    model_config = {"extra": "forbid"}
    tglblokir: date | None
    keteblokir: str | None = Field(None, max_length=255)


class StnkRegistration(BaseModel):
    model_config = {"extra": "forbid", "str_strip_whitespace": True}
    daftarstnk: str = Field(min_length=1, max_length=50)
    nostnkb: str = Field(min_length=1, max_length=50)
    nobpkb: str = Field(min_length=1, max_length=50)
    tglcetakstnk: date
    tglstnk: date
    sdstnk: date
    nodaftar: str | None = Field(None, max_length=30)


class StnkEndorsement(BaseModel):
    model_config = {"extra": "forbid"}
    nosah1: str | None
    tglsah1: date | None
    nosah2: str | None
    tglsah2: date | None
    nosah3: str | None
    tglsah3: date | None
    nosah4: str | None
    tglsah4: date | None
