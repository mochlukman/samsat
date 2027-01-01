from datetime import date
from decimal import Decimal
from typing import List, Optional, TypeVar, Generic

from pydantic import BaseModel
from enum import Enum

T = TypeVar('T')

class PaginatedResponse(BaseModel, Generic[T]):
    total: int
    page: int
    limit: int
    data: List[T]

class PenetapanPendingDTO(BaseModel):
    idpendataan: int
    idwpdata: int
    nopol: str
    pemilik: str
    wilayah: str
    masaawal: Optional[date] = None
    masaakhir: Optional[date] = None
    tglpendataan: Optional[date] = None
    uptd: str

class PenetapanPajakProvinsiDTO(BaseModel):
    pkb: Decimal
    bbnkb: Decimal = Decimal("0")
    opsenpkb: Decimal = Decimal("0")
    opsenbbnkb: Decimal = Decimal("0")
    totalprovinsi: Decimal
    totalopsen: Decimal
    grandtotal: Decimal

class PenetapanPajakPokokDTO(BaseModel):
    pokokpkb: Decimal
    pokokbbnkb: Decimal = Decimal("0")
    pokokswdkljj: Decimal = Decimal("0")
    pokokpnbp: Decimal = Decimal("0")
    total: Decimal

class PendataanDetailDTO(BaseModel):
    uptd: str
    tglpendataan: date
    awal: date
    akhir: date
    kdflow: str
    nmflow: str
    jatuhtempo: date

class PenetapanDetailDTO(BaseModel):
    idpendataan: int
    idwpdata: int
    nopol: str
    spt: str
    kdflow: str
    data_kendaraan: dict
    namabadan: Optional[str] = None
    alamat: Optional[str] = None
    nobpkb: str
    nostnk: Optional[str] = None
    norangka: str
    nomesin: str
    tglstnk: date
    sdstnk: date
    kdrek: Optional[str] = None
    nmjnspendapatan: Optional[str] = None
    pendataan: Optional[PendataanDetailDTO] = None
    pajakprovinsi: Optional[PenetapanPajakProvinsiDTO] = None
    pajakpokok: Optional[PenetapanPajakPokokDTO] = None

class ProcessPenetapanMasaPajakDetail(BaseModel):
    awal: date
    akhir: date
    pajak: Decimal
    denda: Decimal = Decimal("0")
    kenaikan: Decimal = Decimal("0")
    opsprov: Decimal = Decimal("0")
    opskota: Decimal = Decimal("0")
    dendaops: Decimal = Decimal("0")

class ProcessPenetapanRequest(BaseModel):
    idpendataan: int
    idwpdata: int
    tglpenetapan: date
    tgljatuhtempo: date
    pajakprovinsi: PenetapanPajakProvinsiDTO
    pajakpokok: PenetapanPajakPokokDTO

class ProcessPenetapanResponse(BaseModel):
    idpenetapan: int
    idkohir: int
    nokohir: str

class PenetapanStatus(str, Enum):
    TERDATA = "1"
    SKP = "2"
    SKP_KETETAPAN = "3"
    KB = "4"

    @property
    def penetapan_label(self) -> str:
        """Return display name for penetapan. SKP_KETETAPAN is remapped to SKP
        because it is a backend-only distinction."""
        if self == PenetapanStatus.SKP_KETETAPAN or self == PenetapanStatus.KB:
            return "SKP"
        return self.name
    
    @property
    def pembayaran_label(self) -> str:
        """Return display name for pembayaran. SKP_KETETAPAN is remapped to SKP
        because it is a backend-only distinction."""
        if self == PenetapanStatus.SKP_KETETAPAN:
            return "SKP"
        return self.name