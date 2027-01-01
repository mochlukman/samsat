from datetime import date, datetime
from decimal import Decimal
from typing import Generic, List, Optional, TypeVar

from pydantic import BaseModel, Field
from app.core.exceptions import UnprocessableEntityError
from app.schemas.hitung_tarif_schema import CalculateResponseData, MasaPajakDTO

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    total: int
    page: int
    limit: int
    data: List[T]

class EligibleTaxpayersDTO(BaseModel):
    nopol: str
    pemilik: str
    jenis: str
    wilayah: str
    masaakhir: date
    idwp: int

    count: int

class VehicleDetailDTO(BaseModel):
    jnskendid: str
    jnskend: str
    cylinder: str
    thnbuat: str
    warna: str
    bbm: str
    kendke: int
    jnsguna: str
    merk: str
    namatarif: str

class TaxPayerDetailDTO(BaseModel):
    nopol: str
    vehicle_detail: VehicleDetailDTO
    masaakhir: str
    pemilik: str
    alamat: str
    koderekening: Optional[str] = None
    statusbayar: Optional[str] = None

class SuratTagihanHeaderDTO(TaxPayerDetailDTO):
    idpenagihan: int

class TaxPayerVehicleDetailDTO(TaxPayerDetailDTO):
    nopollama: Optional[str] = None
    masa_pajak: Optional[MasaPajakDTO] = None

class SuratTagihanCalculateRequest(BaseModel):
    kdflow: str = Field(min_length=1, max_length=30)
    yearcount: int = Field(ge=1, le=20)
    calculation_date: date

class SuratTagihanCreateRequest(BaseModel):
    kdflow: str = Field(min_length=1, max_length=30)
    yearcount: int = Field(ge=1, le=20)
    idwp: int = Field(gt=0)
    masawal: date
    masaakhir: date 
    tglhitung: date
    pokokpkb: Decimal
    pokokbbn: Decimal
    pokokswd: Decimal
    dendapkb: Decimal
    dendabbn: Decimal
    dendaswd: Decimal
    idpetugas: int
    idpenandatanganan: int

    def verified(self, calculated: CalculateResponseData):
        period = calculated.masa_pajak
        if (self.masawal, self.masaakhir) != (period.awalskp, period.akhirskp):
            raise UnprocessableEntityError({"masawal": "Periode tidak sesuai dengan perhitungan."})
        amounts = {
            "pokokpkb": calculated.pokok_pkb, "pokokbbn": calculated.pokok_bbnkb,
            "pokokswd": calculated.pokok_swdkllj, "dendapkb": calculated.denda_pkb,
            "dendabbn": calculated.denda_bbnkb, "dendaswd": calculated.denda_swdkllj,
        }
        if sum(amounts.values()) <= 0 or any(
            value < 0 or getattr(self, key) != value for key, value in amounts.items()
        ):
            raise UnprocessableEntityError({"nominal": "Nominal tidak valid. Hitung ulang tagihan."})
        return self.model_copy(update=amounts)


class SuratTagihanUpdateRequest(BaseModel):
    status: Optional[str] = None
    tglsurat: Optional[datetime] = None
    tglstatus: Optional[datetime] = None
    penandatanganan: Optional[str] = None
    petugas: Optional[str] = None
    dokumen: Optional[bytes] = None
    ekstensi: Optional[str] = None
    tglreward: Optional[datetime] = None
    tglpaid: Optional[datetime] = None

class SuratTagihanCreateResponse(BaseModel):
    objekbadanno: str
    namabadan: str
    alamat: str
    telepon: str
    merktype: str
    masapajak: str
    pokokpkb: Decimal
    dendapkb: Decimal
    pokokswd: Decimal
    dendaswd: Decimal
    total: Decimal
    tglteguran: str
    nama_penandatanganan: str
    nip_penandatangan: str
    nama_petugas: str
    namaupt: str

class SuratTagihanDTO(BaseModel):
    no: int
    masaawal: date
    masaakhir: date
    tglteguran: date
    tglreward: Optional[date] = None
    penandatanganan: str
    petugas: str
    tagihan: Decimal
    tglbuat: Optional[datetime] = None
    status: str

class SuratTagihanListItemDTO(BaseModel):
    nopol: str
    pemilik: str
    jenis: str
    wilayah: str
    status: str
    akhirskp: Optional[date] = None
    count: int
    idpenagihan: int

class SuratTagihanDetailResponse(BaseModel):
    surat_tagihan_header: SuratTagihanHeaderDTO
    surat_tagihan_details: List[SuratTagihanDTO]

class CetakLaporanBaseHeader(BaseModel):
    namaupt: str
    header_text: str
    tglsurat_start: str
    tglsurat_end: str
    nama_penandatanganan: Optional[str] = None
    nip_penandatanganan: Optional[str] = None

class CetakLaporanRincianDetail(BaseModel):
    no: int
    no_stpd: str
    nopol: str
    tagihan_tanggal: date
    tagihan_masa: str
    tagihan_jumlah: Decimal
    bayar_tanggal: date
    bayar_masa: str
    bayar_jumlah: Decimal
    petugas: str

class CetakLaporanRincianHeader(CetakLaporanBaseHeader):
    tagihan_total_masa: int
    tagihan_total_jumlah: Decimal
    bayar_total_masa: int
    bayar_total_jumlah: Decimal
    
class CetakLaporanRincianResponse(BaseModel):
    header: CetakLaporanRincianHeader
    detail: List[CetakLaporanRincianDetail]

class CetakLaporanRewardDetail(BaseModel):
    no: int
    penagih: str
    stpd_penagihan: int
    stpd_terbayar: int
    skp_terbayar_r2: int
    skp_terbayar_r4: int
    skp_terbayar_jumlah: int
    reward_r2: int
    reward_r4: int
    reward_jumlah: int

class CetakLaporanRewardHeader(CetakLaporanBaseHeader):
    stpd_penagihan_total: int
    stpd_terbayar_total: int
    skp_terbayar_r2_total: int
    skp_terbayar_r4_total: int
    skp_terbayar_jumlah_total: int
    reward_r2_total: int
    reward_r4_total: int
    reward_jumlah_total: int

class CetakLaporanBaseResponse(BaseModel):
    header: CetakLaporanBaseHeader

class CetakLaporanRewardResponse(CetakLaporanBaseResponse):
    header: CetakLaporanRewardHeader
    detail: List[CetakLaporanRewardDetail]

class CetakLaporanRekapResponse(CetakLaporanBaseResponse):
    header: CetakLaporanRewardHeader
    detail: List[CetakLaporanRewardDetail]
