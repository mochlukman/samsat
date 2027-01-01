from datetime import date
from decimal import Decimal
from typing import Annotated, List, Optional, TypeVar, Generic

from pydantic import BaseModel, ConfigDict, PositiveInt, StringConstraints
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
    obn: str
    nopol: str
    spt: str
    pajak: Decimal
    swd: str
    bbn: str
    pnb: str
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


class PendataanSptDTO(BaseModel):
    spt: str
    obyekbadanid: int
    idpendataan: int
    masaawal: date | None = None
    masaakhir: date | None = None


class DeletePendataanRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nopol: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30)]
    idpendataan: PositiveInt

class PenetapanStatus(str, Enum):
    INACTIVE = "0"
    ACTIVE = "1"

    @property
    def penetapan_label(self) -> str:
        return "Tidak Aktif" if self == PenetapanStatus.INACTIVE else "Aktif"
    
    @property
    def pembayaran_label(self) -> str:
        return "Tidak Aktif" if self == PenetapanStatus.INACTIVE else "Aktif"
