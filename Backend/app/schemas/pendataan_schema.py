from datetime import date
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel
from typing import TypeVar, Generic
from enum import Enum

T = TypeVar('T')

class PendataanStatus(str, Enum):
    TERDATA = "1"
    SKP = "2"
    SKP_KETETAPAN = "3"
    KB = "4"
    NTPD = "5"

    @property
    def pendataan_label(self) -> str:
        """Return display name for pendataan. SKP_KETETAPAN is remapped to SKP
        because it is a backend-only distinction."""
        if self == PendataanStatus.SKP_KETETAPAN or self == PendataanStatus.KB or self == PendataanStatus.NTPD:
            return "SKP"
        return self.name
    
    @property
    def pembayaran_label(self) -> str:
        """Return display name for pembayaran. SKP_KETETAPAN is remapped to SKP
        because it is a backend-only distinction."""
        if self == PendataanStatus.SKP_KETETAPAN:
            return "SKP"
        return self.name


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


class PendataanFlowDTO(BaseModel):
    kdflow: str
    nmflow: str


class CalculateTaxRequest(BaseModel):
    idwp: int
    kdflow: str
    is_luar_wilayah: bool
    is_match: bool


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


class CalculateTaxResponseData(BaseModel):
    spt: str
    nopol: str
    data_kendaraan: CalculateTaxVehicleDataDTO
    namabadan: Optional[str] = None
    alamat: Optional[str] = None
    norangka: Optional[str] = None
    nomesin: Optional[str] = None
    nobpkb: Optional[str] = None
    nostnkb: Optional[str] = None
    awalskp: Optional[date] = None
    akhirskp: Optional[date] = None
    tglstnk: Optional[date] = None
    sdstnk: Optional[date] = None
    lastskp: Optional[str] = None
    kdrek: Optional[str] = None
    nmjnspendapatan: Optional[str] = None
    masa_pajak: List[MasaPajakDetailDTO]
    total_pajak: Decimal
    total_denda: Decimal
    grand_total: Decimal


class SavePendataanRequest(BaseModel):
    idwp: int
    kdflow: str
    spt: str
    is_luar_wilayah: bool
    masa_pajak_details: List[MasaPajakDetailDTO]


class SavePendataanResponseData(BaseModel):
    idpendataan: int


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
