from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class MasterKendaraanHitungTarifItem(BaseModel):
    idwp: int
    objekbadanno: str
    namabadan: Optional[str] = None
    nmjnspendapatan: Optional[str] = None
    wilayah: Optional[str] = None


class PaginatedKendaraanResponse(BaseModel):
    total: int
    page: int
    limit: int
    items: List[MasterKendaraanHitungTarifItem]


class HitungTarifFlowItem(BaseModel):
    kdflow: str
    nmflow: str
    status: Optional[str] = None


class VehicleDetailDTO(BaseModel):
    idwp: int
    objekbadanno: str
    nopollama: Optional[str] = None
    namabadan: Optional[str] = None
    namapemilik: Optional[str] = None
    nik: Optional[str] = None
    alamat: Optional[str] = None
    idkabkokta: Optional[int] = None
    nmkabkota: Optional[str] = None
    idkecamatan: Optional[int] = None
    nmkecamatan: Optional[str] = None
    idkelurahan: Optional[int] = None
    nmkelurahan: Optional[str] = None
    jnskendid: Optional[str] = None
    merk: Optional[str] = None
    tipe: Optional[str] = None
    tahunbuat: Optional[int] = None
    kodebbm: Optional[str] = None
    bbm: Optional[str] = None
    cylinder: Optional[int] = None
    norangka: Optional[str] = None
    nomesin: Optional[str] = None
    nobpkb: Optional[str] = None
    warna: Optional[str] = None
    kdplat: Optional[str] = None
    nostnkb: Optional[str] = None
    daftarstnk: Optional[str] = None
    tglcetakstnk: Optional[date] = None
    tglstnk: Optional[date] = None
    sdstnk: Optional[date] = None
    awalskp: Optional[date] = None
    akhirskp: Optional[date] = None
    kdguna: Optional[str] = None
    kdmilik: Optional[str] = None
    kendke: Optional[int] = None
    status: Optional[str] = None
    stblokir: Optional[str] = None
    jnskend: Optional[str] = None
    idrt: Optional[int] = None
    idrw: Optional[int] = None
    nmrt: Optional[str] = None
    nmrw: Optional[str] = None
    nmtarif: Optional[str] = None


class MasaPajakDTO(BaseModel):
    awalskp: Optional[date] = None
    akhirskp: Optional[date] = None
    periode: Optional[str] = None
    yearcount: Optional[int] = None
    remainingmonths: Optional[int] = None


class PreCalculateRequest(BaseModel):
    idwp: int
    kdflow: str
    penerbitan_stnk: bool = False
    penerbitan_tnkb: bool = False
    pengesahan_stnk: bool = False
    perpanjangan_stnk: bool = False


class PreCalculateResponseData(BaseModel):
    nmflow: str
    objekbadanno: str
    data_kendaraan: VehicleDetailDTO
    masa_pajak: MasaPajakDTO
    nopollama: Optional[str] = None
    namabadan: Optional[str] = None
    alamat: Optional[str] = None
    kdrek: Optional[str] = None
    nmjnspendapatan: Optional[str] = None
    tanggal_hitung: date
    options: Dict[str, bool]


class CalculateRequest(BaseModel):
    idwp: int
    kdflow: str
    penerbitan_stnk: bool = False
    penerbitan_tnkb: bool = False
    pengesahan_stnk: bool = False
    perpanjangan_stnk: bool = False
    yearcount: Optional[int] = Field(default=None, ge=1, le=30)
    tax_relief_program_id: Optional[int] = Field(default=None, ge=1)


class CalculateResultDTO(BaseModel):
    pokok_pkb: Decimal = Decimal("0")
    pokok_bbnkb: Decimal = Decimal("0")
    pokok_swdkllj: Decimal = Decimal("0")
    admin_stnk: Decimal = Decimal("0")
    admin_tnkb: Decimal = Decimal("0")
    denda_pkb: Decimal = Decimal("0")
    denda_bbnkb: Decimal = Decimal("0")
    denda_swdkllj: Decimal = Decimal("0")
    denda_admin_stnk: Decimal = Decimal("0")
    jumlah_pokok: Decimal = Decimal("0")
    jumlah_denda: Decimal = Decimal("0")
    jumlah_tagihan: Decimal = Decimal("0")


class TaxComponentResultDTO(BaseModel):
    component_code: str
    principal: Decimal
    penalty: Decimal
    principal_relief: Decimal
    penalty_relief: Decimal
    principal_payable: Decimal
    penalty_payable: Decimal
    payable: Decimal


class AppliedReliefDTO(BaseModel):
    program_id: int
    program_code: str
    program_name: str
    rule_id: int
    component_code: str
    charge_type: str
    relief_type: str
    relief_value: Decimal
    original_amount: Decimal
    relief_amount: Decimal
    payable_amount: Decimal


class CalculateResponseData(BaseModel):
    nmflow: str
    objekbadanno: str
    data_kendaraan: VehicleDetailDTO
    masa_pajak: MasaPajakDTO
    nopollama: Optional[str] = None
    namabadan: Optional[str] = None
    alamat: Optional[str] = None
    kdrek: Optional[str] = None
    nmjnspendapatan: Optional[str] = None
    tanggal_hitung: date
    options: Dict[str, bool]
    # Calculation Results
    pokok_pkb: Decimal = Decimal("0")
    pokok_bbnkb: Decimal = Decimal("0")
    pokok_swdkllj: Decimal = Decimal("0")
    admin_stnk: Decimal = Decimal("0")
    admin_tnkb: Decimal = Decimal("0")
    denda_pkb: Decimal = Decimal("0")
    denda_bbnkb: Decimal = Decimal("0")
    denda_swdkllj: Decimal = Decimal("0")
    denda_admin_stnk: Decimal = Decimal("0")
    jumlah_pokok: Decimal = Decimal("0")
    jumlah_denda: Decimal = Decimal("0")
    jumlah_tagihan: Decimal = Decimal("0")
    jumlah_tagihan_payable: Decimal = Decimal("0")
    components: List[TaxComponentResultDTO] = Field(default_factory=list)
    applied_reliefs: List[AppliedReliefDTO] = Field(default_factory=list)


class CetakHitungTarifRequest(BaseModel):
    idwp: int
    kdflow: str
    penerbitan_stnk: bool = False
    penerbitan_tnkb: bool = False
    pengesahan_stnk: bool = False
    perpanjangan_stnk: bool = False
    yearcount: Optional[int] = Field(default=None, ge=1, le=30)
    tax_relief_program_id: Optional[int] = Field(default=None, ge=1)

class CetakResponseData(CalculateResponseData):
    alamat2: Optional[str] = None
    namatarif: Optional[str] = None

class CetakHitungTarifResponseData(BaseModel):
    idwp: int
    kdflow: str
    cetak_payload: CetakResponseData
