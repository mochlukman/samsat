from datetime import date
from decimal import Decimal
from typing import Generic, List, Literal, Optional, TypeVar

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, model_validator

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
    allow_calculate: bool = False
    status: Literal["SSPD", "KB", "NTPD", "-"] = "-"
    validjr: Optional[str] = None
    validpol: Optional[str] = None
    police_approved: bool = False
    lokasi: Optional[str] = None
    noseri: Optional[str] = None
    idbank: Optional[str] = None
    ntpd: Optional[str] = None
    kodebayar: Optional[str] = None


class PembayaranCalculationDTO(BaseModel):
    idkohir: int
    harusbayar: Decimal
    validjr: Optional[str] = None
    validpol: Optional[str] = None


# ---------------------------------------------------------------------------
# Detail
# ---------------------------------------------------------------------------

class PembayaranDetailDTO(BaseModel):
    idpenetapan: int
    idkohir: int
    nokohir: Optional[str] = None
    nopol: str
    nopol_tampil: Optional[str] = None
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
    tglntpd: Optional[date] = None
    skrupt: Optional[str] = None
    namatarif: Optional[str] = None
    progresif: Optional[Decimal] = None
    pajakdetail: List[dict] = None
    idbayar: Optional[int] = None
    model: Optional[str] = None
    guna: Optional[str] = None
    bendahara: Optional[str] = None
    jmlbayar: Optional[Decimal] = None
    jmlbayardenda: Optional[Decimal] = None
    jmlkurangbayar: Optional[Decimal] = None
    sudah_dibayar: Optional[Decimal] = None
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
    noseri: Optional[str] = Field(None, pattern=r"^[0-9]{10}$")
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

class SynchronizePembayaranV2Request(BaseModel):
    kodebayar: str = Field(
        validation_alias=AliasChoices("kodebayar", "kdBayar"),
        pattern=r"^([0-9]{10})?[0-9]{16}$",
        description="16-digit billing code or 26-digit SP_PG_PAY code",
    )
    jmlbayar: int = Field(validation_alias=AliasChoices("jmlbayar", "amount"), ge=0, le=2147483647)
    terminal_id: str = Field(validation_alias=AliasChoices("terminal_id", "terminalId"), min_length=1, max_length=25)


class SynchronizePembayaranV2Response(BaseModel):
    statuscode: str
    statusdesc: str
    kodebayar: str
    ntpd: str
    tglntpd: date
    idbank: str
    jmlbayar: int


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
    model_config = ConfigDict(str_strip_whitespace=True)

    idkohir: Optional[int] = Field(None, gt=0)
    idbayar: Optional[int] = Field(None, gt=0, description="Alternatif idkohir untuk klien lama.")
    noseri: str = Field(pattern=r"^[0-9]{10}$")
    namapenyetor: Optional[str] = Field(None, min_length=1, max_length=100)
    all: bool = Field(False, description="Pilih beberapa SKP berdasarkan nopol dan tanggal bayar.")
    nopol: Optional[str] = Field(None, min_length=1, max_length=30)
    tglbayar: Optional[date] = None
    noseri_lama: Optional[str] = Field(None, min_length=1, max_length=20)
    pg: bool = Field(False, description="Batasi pilihan multi-SKP berdasarkan NTPD.")
    ntpd: Optional[str] = Field(None, min_length=1, max_length=50)

    @model_validator(mode="after")
    def validate_target(self):
        if self.noseri.endswith("00000000"):
            raise ValueError("Nomor seri nol hanya untuk pembayaran yang belum memiliki nomor seri.")
        if self.all:
            if not self.nopol or not self.tglbayar:
                raise ValueError("nopol dan tglbayar wajib untuk all=true.")
            if self.pg and not self.ntpd:
                raise ValueError("ntpd wajib untuk pg=true.")
        elif not (self.idkohir or self.idbayar):
            raise ValueError("Masukkan idkohir atau idbayar.")
        return self
