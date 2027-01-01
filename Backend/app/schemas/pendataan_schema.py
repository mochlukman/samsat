from calendar import monthrange
from datetime import date
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, model_validator
from typing import TypeVar, Generic
from enum import Enum

T = TypeVar('T')

class PendataanStatus(str, Enum):
    INACTIVE = "0"
    ACTIVE = "1"

    @property
    def pendataan_label(self) -> str:
        return RecordStatus.label(self.value)
    
    @property
    def pembayaran_label(self) -> str:
        return RecordStatus.label(self.value)


class RecordStatus(str, Enum):
    INACTIVE = "0"
    ACTIVE = "1"

    @staticmethod
    def label(value: str) -> str:
        value = str(value)
        if value == RecordStatus.INACTIVE.value:
            return "Tidak Aktif"
        if value in {"1", "2", "3", "4", "5"}:
            return "Aktif"
        return value


class PaginatedResponse(BaseModel, Generic[T]):
    total: int
    page: int
    limit: int
    data: List[T]


class PendataanAntreanDTO(BaseModel):
    idwp: int
    nopol: str
    pemilik: str
    lokasi_bayar: str
    diajukan: str


class PendataanNopolSearchDTO(BaseModel):
    idwp: int
    nopol: str
    pemilik: str
    obn: str
    objekbadanid: Optional[int] = None
    jenis: str
    tgldaftar: Optional[date] = None
    koderek: Optional[str] = None
    noktp: Optional[str] = None
    alamatbadan: Optional[str] = None
    kelurahan: Optional[str] = None
    kecamatan: Optional[str] = None
    wilayah: str
    status_label: str


class PendataanKendaraanDTO(BaseModel):
    idwp: int
    nopol: str
    pemilik: str
    jenis: str
    wilayah: str
    status_label: str
    status_code: str
    is_blokir: bool
    is_stnk_valid: bool


class MasaPajakDetailDTO(BaseModel):
    awal: date
    akhir: date
    pajak: Decimal
    denda: Decimal = Decimal("0")
    status: Optional[str] = None


class PendataanTaxPeriodDTO(BaseModel):
    awal: date | None
    akhir: date | None
    pajak: Decimal
    denda: Decimal = Decimal("0")
    status: str
    tglpendataan: date | None
    spt: str


class PendataanFlowDTO(BaseModel):
    kdflow: str
    nmflow: str


class CalculateTaxRequest(BaseModel):
    idwp: int | None = None
    kdflow: str
    is_luar_wilayah: bool
    is_match: bool
    objekbadanid: int | None = None

    @model_validator(mode="after")
    def require_vehicle_identifier(self) -> "CalculateTaxRequest":
        if self.idwp is None and self.objekbadanid is None:
            raise ValueError("idwp atau objekbadanid harus diisi")
        return self


class CalculateTaxVehicleDataDTO(BaseModel):
    jnskendid: Optional[str] = None
    jnskend: Optional[str] = None
    cylinder: Optional[int] = None
    bbm: Optional[str] = None
    tahunbuat: Optional[int] = None
    warna: Optional[str] = None
    kendke: Optional[int] = None
    guna: Optional[str] = None
    merk: Optional[str] = None
    tipe: Optional[str] = None
    idmerk: int | None = None
    kodebbm: str | None = None
    kdguna: str | None = None
    kdplat: str | None = None
    nopollama: str | None = None
    rodakend: int | None = None


class CalculateTaxVehicleContextDTO(BaseModel):
    idwp: int
    objekbadanid: int | None = None
    nopol: str
    data_kendaraan: CalculateTaxVehicleDataDTO
    namabadan: Optional[str] = None
    namapemilik: str | None = None
    alamat: Optional[str] = None
    kota: str | None = None
    kelurahan: str | None = None
    lokasi: int | None = None
    idjnsd: int | None = None
    omzetbase: str | None = None
    omzetid: str | None = None
    masapendapatan: str | None = None
    norangka: Optional[str] = None
    nomesin: Optional[str] = None
    nobpkb: Optional[str] = None
    nostnkb: Optional[str] = None
    tglskp: date | None = None
    awalskp: Optional[date] = None
    akhirskp: Optional[date] = None
    tglstnk: Optional[date] = None
    sdstnk: Optional[date] = None
    lastskp: Optional[str] = None
    kdrek: Optional[str] = None
    nmjnspendapatan: Optional[str] = None


class CalculateTaxResponseData(CalculateTaxVehicleContextDTO):
    spt: str
    tk: str = "0"
    progresif: Decimal = Decimal("0")
    masa_pajak: List[PendataanTaxPeriodDTO]
    total_pajak: Decimal
    total_denda: Decimal
    grand_total: Decimal


class SavePendataanRequest(BaseModel):
    idwp: int
    kdflow: str
    spt: Optional[str] = None
    is_luar_wilayah: bool
    masa_pajak_details: List[MasaPajakDetailDTO]

    @model_validator(mode="after")
    def validate_periods(self):
        previous = None
        for period in self.masa_pajak_details:
            start, end = period.awal, period.akhir
            if previous is not None and previous != start:
                raise ValueError("Masa pajak harus berurutan dan bersambung.")
            anniversary = date(end.year, start.month, min(start.day, monthrange(end.year, start.month)[1]))
            if self.kdflow[:2] in {"11", "22"} and (len(self.masa_pajak_details) != 1 or end.year != start.year + 1):
                raise ValueError("Masa pajak untuk alur ini harus satu tahun.")
            if end <= start or end != anniversary:
                raise ValueError("Masa pajak harus dalam tahun penuh.")
            previous = end
        return self


class SavePendataanResponseData(BaseModel):
    idpendataan: int
    idpendataan_list: List[int]
    spt_list: List[str]


class PendataanHistoryDTO(BaseModel):
    idpendataan: int
    spt: str
    idwpdata: int
    tglpendataan: Optional[date] = None
    masaawal: Optional[date] = None
    masaakhir: Optional[date] = None
    tarifpjk: Decimal
    kdflow: Optional[str] = None
    status: str
