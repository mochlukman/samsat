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

class SetoranPajakListItemDTO(BaseModel):
    idsts: int
    nosts: Optional[str] = None
    uptd_penyetor: Optional[str] = None
    penyetor: Optional[str] = None
    tglsts: Optional[date] = None
    jumlah: Optional[Decimal] = Decimal("0")
    statbayar: Optional[str] = None


# ---------------------------------------------------------------------------
# Create / Update STS Header
# ---------------------------------------------------------------------------

class SetoranPajakCreateRequest(BaseModel):
    tglsts: date
    keterangan: str
    idupt: int
    idbend: int


class SetoranPajakUpdateRequest(BaseModel):
    tglsts: Optional[date] = None
    keterangan: Optional[str] = None
    idupt: Optional[int] = None
    idbend: Optional[int] = None


class SetoranPajakCreateResponse(BaseModel):
    idsts: int
    nosts: str
    tglsts: Optional[date] = None
    keterangan: Optional[str] = None
    idupt: Optional[int] = None
    idbend: Optional[int] = None
    statbayar: Optional[str] = None
    setorandari: Optional[str] = None


class SetoranPajakUpdateResponse(BaseModel):
    idsts: int
    nosts: Optional[str] = None
    tglsts: Optional[date] = None
    keterangan: Optional[str] = None


# ---------------------------------------------------------------------------
# STS Detail
# ---------------------------------------------------------------------------

class StsDetailItemDTO(BaseModel):
    idstsdet: Optional[int]
    skp: Optional[str] = None
    noseri: Optional[str] = None
    masa_stnk: Optional[str] = None
    jenis_kendaraan: Optional[str] = None
    nopol: Optional[str] = None
    nama_pemilik: Optional[str] = None
    tarif_pajak: Optional[Decimal] = Decimal("0")
    denda: Optional[Decimal] = Decimal("0")


class StsRekapItemDTO(BaseModel):
    kdrek: Optional[str] = None
    jenis_pajak: Optional[str] = None
    jumlah: Optional[Decimal] = Decimal("0")


class SetoranPajakDetailDTO(BaseModel):
    idsts: int
    nosts: Optional[str] = None
    tglsts: Optional[date] = None
    keterangan: Optional[str] = None
    uptd_penyetor: Optional[str] = None
    penyetor: Optional[str] = None
    statbayar: Optional[str] = None
    details: List[StsDetailItemDTO] = []
    rekap: List[StsRekapItemDTO] = []
    total_setoran: Optional[Decimal] = Decimal("0")


# ---------------------------------------------------------------------------
# Available Payments
# ---------------------------------------------------------------------------

class AvailablePaymentDTO(BaseModel):
    idbayar: Optional[int] = None
    noseri: Optional[str] = None
    skp: Optional[str] = None
    masa_stnk: Optional[str] = None
    nopol: Optional[str] = None
    pemilik: Optional[str] = None
    idrekd: Optional[int] = None
    idjnsd: Optional[int] = None
    kdrek: Optional[str] = None
    jenis_kendaraan: Optional[str] = None
    jenis_tarif: Optional[str] = None
    jumlah: Optional[Decimal] = Decimal("0")
    nokohir: Optional[str] = None


# ---------------------------------------------------------------------------
# Save Details (Bulk)
# ---------------------------------------------------------------------------

class SaveDetailItem(BaseModel):
    idjnsd: int
    nilaists: Decimal
    idbayar: Optional[int] = None
    nokohir: str
    tipe: str


class SaveDetailRequest(BaseModel):
    items: List[SaveDetailItem]


class SaveDetailResponse(BaseModel):
    idsts: int
    inserted_count: int
    total_details: int


# ---------------------------------------------------------------------------
# Update Detail
# ---------------------------------------------------------------------------

class UpdateDetailRequest(BaseModel):
    idjnsd: Optional[int] = None
    nilaists: Optional[Decimal] = None


# ---------------------------------------------------------------------------
# Bendahara Dropdown
# ---------------------------------------------------------------------------

class BendaharaDTO(BaseModel):
    idbend: int
    nama: Optional[str] = None
    jabatan: Optional[str] = None


# ---------------------------------------------------------------------------
# Pegawai for Signature
# ---------------------------------------------------------------------------

class PegawaiDTO(BaseModel):
    nama: Optional[str] = None
    nip: Optional[str] = None


# ---------------------------------------------------------------------------
# Cetak (Print)
# ---------------------------------------------------------------------------

class CetakDTO(BaseModel):
    nosts: Optional[str] = None
    header: str = "PEMERINTAH PROVINSI MALUKU UTARA"
    total_nominal: Optional[Decimal] = Decimal("0")
    terbilang: Optional[str] = None
    tglsetor: Optional[date] = None
    total_pkb: Optional[Decimal] = Decimal("0")
    total_bbn_kb: Optional[Decimal] = Decimal("0")
    nama_bendahara: Optional[str] = None
    nip_bendahara: Optional[str] = None
    pangkat_bendahara: Optional[str] = None
    user_signature_name: Optional[str] = None
    user_signature_nip: Optional[str] = None
    user_signature_pangkat: Optional[str] = None
    jabatan: Optional[str] = None # jabatan bendahara
    user_signature_jabatan: Optional[str] = None # jabatan mengetahui
    nama_upt: Optional[str] = None

class CetakDetailRekapDTO(BaseModel):
    kode_rekening: str
    nama_pendapatan: str
    nilai: Decimal

class CetakDetailRinciDTO(BaseModel):
    kode_rekening: str
    nama_pendapatan: str
    fisik: Optional[str] = None
    pokok: Optional[Decimal] = None
    denda: Optional[Decimal] = None
    jumlah: Optional[Decimal] = None
    
class CetakRekapDTO(CetakDTO):
    pkb_rekap_details: List[CetakDetailRekapDTO]
    bbnkb_rekap_details: List[CetakDetailRekapDTO]
    denda_pkb_rekap_details: List[CetakDetailRekapDTO]
    denda_bbnkb_rekap_details: List[CetakDetailRekapDTO]

class CetakRinciDTO(CetakDTO):
    pkb_rinci_details: List[CetakDetailRinciDTO]
    bbnkb_rinci_details: List[CetakDetailRinciDTO]
    pokok_pkb: Optional[Decimal] = None
    denda_pkb: Optional[Decimal] = None
    pokok_bbnkb: Optional[Decimal] = None
    denda_bbnkb: Optional[Decimal] = None
    kode_rekening_pkb: Optional[str] = None
    kode_rekening_bbnkb: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
