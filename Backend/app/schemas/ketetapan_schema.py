from datetime import date, datetime
from decimal import Decimal
from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel, validator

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
    lokasi: Optional[str] = None         # idkabkota.akronim
    denda: Optional[Decimal] = Decimal("0")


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
    denda: Decimal
    tgldenda: datetime                      # stored as tglkurangbayar
    keterangan: Optional[str] = None        # optional note on TransDataKohir

    @validator("denda")
    def denda_non_negative(cls, v):
        if v < 0:
            raise ValueError("denda must be >= 0")
        return v


class UpdateDendaResponse(BaseModel):
    idpenetapan: int
    denda: Decimal


