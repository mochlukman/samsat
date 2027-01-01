from datetime import date
from decimal import Decimal
from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    total: int
    page: int
    limit: int
    data: List[T]


# ---------------------------------------------------------------------------
# List
# ---------------------------------------------------------------------------

class PembayaranListItemDTO(BaseModel):
    idpenetapan: int
    idkohir: int
    nokohir: Optional[str] = None
    nopol: str
    pemilik: str
    jenis: Optional[str] = None
    tgljatuhtempo: Optional[date] = None
    skp: Optional[str] = None
    statbayar: Optional[str] = None
    status: Optional[str] = None           # frontend_label (SKP / KB)
    validjr: Optional[str] = None
    validpol: Optional[str] = None
    lokasi: Optional[str] = None
    noseri: Optional[str] = None
    idbank: Optional[str] = None
    ntpd: Optional[str] = None
    kodebayar: Optional[str] = None


# ---------------------------------------------------------------------------
# Detail
# ---------------------------------------------------------------------------

class PembayaranDetailDTO(BaseModel):
    idpenetapan: int
    idkohir: int
    nokohir: Optional[str] = None
    nopol: str
    pemilik: str
    alamat: Optional[str] = None
    norangka: Optional[str] = None
    nomesin: Optional[str] = None
    nobpkb: Optional[str] = None
    nostnk: Optional[str] = None
    tglpenetapan: Optional[date] = None
    tgljatuhtempo: Optional[date] = None
    masaawal: Optional[date] = None
    masaakhir: Optional[date] = None
    validjr: Optional[str] = None
    validpol: Optional[str] = None
    pajakprovinsi: Optional[dict] = None
    pajakpokok: Optional[dict] = None
    denda: Optional[dict] = None
    total_bayar: Optional[Decimal] = Decimal("0")
    statbayar: Optional[str] = None
    kdflow: Optional[str] = None
    nmflow: Optional[str] = None
    lokasi: Optional[str] = None
    kdrek: Optional[str] = None
    nmjnspendapatan: Optional[str] = None
    data_kendaraan: Optional[dict] = None
    penetapan_oleh: Optional[str] = None
    pembayaran_di: Optional[str] = None
    status: Optional[str] = None
    kodebayar: Optional[str] = None
    tglkodebayar: Optional[date] = None
    ntpd: Optional[str] = None
    pajakdetail: List[dict] = None
    idbayar: Optional[int] = None
    model: Optional[str] = None
    guna: Optional[str] = None
    bendahara: Optional[str] = None
    jmlbayar: Optional[Decimal] = None
    nosspd: Optional[str] = None
    penyetor: Optional[str] = None
    ketuaupt: Optional[str] = None
 
# ---------------------------------------------------------------------------
# Process Payment Request / Response
# ---------------------------------------------------------------------------

class ProcessPembayaranRequest(BaseModel):
    idpenetapan: int
    idkohir: int
    tglbayar: date
    jmlbayar: Decimal
    noseri: Optional[str] = None
    idbendahara: Optional[int] = None
    is_calculate_all_skp: bool = False


class ProcessPembayaranResponse(BaseModel):
    idpenetapan: int
    kodebayar: str
    tglbayar: date
    jmlbayar: Decimal
    statbayar: str

# ---------------------------------------------------------------------------
# Print Payment Billing Info Request / Response
# ---------------------------------------------------------------------------

class CetakPembayaranRequest(BaseModel):
    kodebayar: str
    tipecetak: Optional[str] = None

# ---------------------------------------------------------------------------
# Synchronize Payment Billing Request / Response
# ---------------------------------------------------------------------------

class SynchronizePembayaranRequest(BaseModel):
    kodebayar: str
    jmlbayar: Decimal

# ---------------------------------------------------------------------------
# Validation Response
# ---------------------------------------------------------------------------

class ValidasiResponse(BaseModel):
    idpenetapan: int
    field: str         # "validjr" or "validpol"
    value: str         # "1"
    validated_by: str  # current_user

class UpdateNoseriRequest(BaseModel):
    idbayar: int
    noseri: str