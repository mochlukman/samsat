from pydantic import BaseModel, ConfigDict
from decimal import Decimal
from datetime import datetime
from typing import Optional

class PenagihanBase(BaseModel):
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
    Status: Optional[str] = None
    StatPenagihan: Optional[str] = None
    DateUpdSurat: Optional[datetime] = None
    TglReward: Optional[datetime] = None
    Dokumen: Optional[bytes] = None
    Ekstensi: Optional[str] = None
    TglStatus: Optional[datetime] = None
    TglPaid: Optional[datetime] = None

class PenagihanCreate(PenagihanBase):
    pass

class PenagihanUpdate(PenagihanBase):
    pass

class PenagihanResponse(PenagihanBase):
    PenagihanID: int
    
    model_config = ConfigDict(from_attributes=True)

class DataWP(BaseModel):
    nomor_stpd: str
    nomor_polisi: str
    pemilik: str
    alamat: str
    telepon: str
    jenis: str
    merk: str
    model: str
    masa_pajak: str

class DataTunggakan(BaseModel):
    pkb: Decimal
    denda_pkb: Decimal
    bbn: Decimal
    denda_bbn: Decimal
    swd: Decimal
    denda_swd: Decimal
    total: Decimal

class PenagihanDetailResponse(BaseModel):
    id: int
    data_wp: DataWP
    data_tunggakan: DataTunggakan
    status_id: Optional[str] = None
    status_name: Optional[str] = None
    dokumen: Optional[str] = None
    ekstensi: Optional[str] = None
    updated_at: datetime
    tgl_reward: Optional[datetime] = None
    tgl_paid: Optional[datetime] = None
    reward_point: Optional[int] = None
    tgl_stpd: Optional[datetime] = None
    tgl_status: Optional[datetime] = None
    koordinat: Optional[str] = None
