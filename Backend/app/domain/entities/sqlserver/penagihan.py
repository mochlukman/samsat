from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Optional

@dataclass
class Penagihan:
    HistoryID: int
    WPID: int
    NoUrut: int
    MasaAwal: datetime
    MasaAkhir: datetime
    TglTeguran: datetime
    PokokPKB: Decimal
    PokokBBN: Decimal
    PokokSWD: Decimal
    DendaPKB: Decimal
    DendaBBN: Decimal
    DendaSWD: Decimal
    Penandatangan: str
    Petugas: str
    UserUpd: str
    DateUpd: datetime
    PenagihanID: Optional[int] = None
    Status: Optional[str] = None
    StatPenagihan: Optional[str] = None
    DateUpdSurat: Optional[datetime] = None
    TglReward: Optional[datetime] = None
    Dokumen: Optional[bytes] = None
    Ekstensi: Optional[str] = None
    TglStatus: Optional[datetime] = None
    TglPaid: Optional[datetime] = None

@dataclass
class PenagihanEnhanced:
    penagihan_id: Optional[int] = None
    nomor_polisi: Optional[str] = None
    pemilik: Optional[str] = None
    alamat: Optional[str] = None
    telepon: Optional[str] = None
    jenis: Optional[str] = None
    merk: Optional[str] = None
    model: Optional[str] = None
    tgl_stnk: Optional[datetime] = None
    sd_stnk: Optional[datetime] = None
    pokok_pkb: Optional[Decimal] = None
    denda_pkb: Optional[Decimal] = None
    pokok_bbn: Optional[Decimal] = None
    denda_bbn: Optional[Decimal] = None
    pokok_swd: Optional[Decimal] = None
    denda_swd: Optional[Decimal] = None
    status_id: Optional[str] = None
    status_name: Optional[str] = None
    dokumen: Optional[bytes] = None
    ekstensi: Optional[str] = None
    date_upd: Optional[datetime] = None
    date_upd_surat: Optional[datetime] = None
    tgl_reward: Optional[datetime] = None
    tgl_paid: Optional[datetime] = None
    reward_point: Optional[int] = None
    tgl_stpd: Optional[datetime] = None
    koordinat: Optional[str] = None
    kota: Optional[str] = None
    kecamatan: Optional[str] = None
    kelurahan: Optional[str] = None
