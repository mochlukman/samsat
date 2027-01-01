from datetime import date, datetime
from decimal import Decimal
from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    total: int
    page: int
    limit: int
    data: List[T]


# ---------------------------------------------------------------------------
# List
# ---------------------------------------------------------------------------

class KetetapanListItemDTO(BaseModel):
    idpenetapan: int
    idkohir: int
    nokohir: Optional[str] = None
    nopol: str
    tnk: Optional[str] = None # kdguna.guna
    pemilik: str
    jenis: Optional[str] = None          # jnskendid.jnskend
    tglpenetapan: Optional[date] = None
    tgljatuhtempo: Optional[date] = None
    lokasi: Optional[str] = None
    denda: Optional[Decimal] = Decimal("0")
    koderek: Optional[str] = None
    vwvjr: Optional[str] = None
    vwvpol: Optional[str] = None
    vwplat: Optional[str] = None
    urplat: str
    nmplat: str
    jt: str
    highlight_umum: bool = False


# ---------------------------------------------------------------------------
# Detail
# ---------------------------------------------------------------------------

class KetetapanDetailDTO(BaseModel):
    idpenetapan: int
    idkohir: int
    nokohir: Optional[str] = None
    nopol: str
    pemilik: str
    tglpenetapan: Optional[date] = None
    tgljatuhtempo: Optional[date] = None
    masaawal: Optional[date] = None
    masaakhir: Optional[date] = None
    tarifpajak: Optional[Decimal] = None
    denda: Optional[Decimal] = Decimal("0")
    opsprov: Optional[Decimal] = None
    opskota: Optional[Decimal] = None
    kdflow: Optional[str] = None
    nmflow: Optional[str] = None
    lokasi: Optional[str] = None
    statbayar: Optional[str] = None
    nostnk: Optional[str] = None
    norangka: Optional[str] = None
    nomesin: Optional[str] = None
    nobpkb: Optional[str] = None
    alamat: Optional[str] = None
    skp: Optional[str] = None
    user_penetapan: Optional[str] = None
    kdrek: Optional[str] = None
    nmjnspendapatan: Optional[str] = None
    data_kendaraan: Optional[dict] = None


# ---------------------------------------------------------------------------
# Update Denda
# ---------------------------------------------------------------------------

class UpdateDendaRequest(BaseModel):
    denda: Decimal = Field(ge=0, max_digits=18, decimal_places=2)
    tgldenda: datetime
    keterangan: Optional[str] = Field(default=None, max_length=256)
    kenaikan: Optional[Decimal] = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    jmlkurangbayar: Optional[Decimal] = Field(default=None, max_digits=18, decimal_places=2)
    penagih: Optional[str] = Field(default=None, max_length=2)


class UpdateDendaResponse(BaseModel):
    idpenetapan: int
    denda: Decimal


class CalculateDendaRequest(BaseModel):
    tgl_hitung: date


class CalculateDendaResponse(BaseModel):
    idpenetapan: int
    tgl_hitung: date
    denda: Decimal


class DendaTariffContext(BaseModel):
    bobot: Decimal | None = None
    jnsumum: str = "DUmOrg"
    opsdnumpkb: Decimal | None = None
    opsdnumbbn: Decimal | None = None
    dnumpkb: Decimal | None = None
    dnumbbn: Decimal | None = None
    dumorg: Decimal | None = None
    dumbrg: Decimal | None = None
    thnawal: int | None = None


class CalculateAssessmentDendaResponse(CalculateDendaResponse):
    tarif: DendaTariffContext
