from pydantic import BaseModel, ConfigDict
from datetime import datetime
from typing import Optional

class MsWPDataBase(BaseModel):
    WPID: int
    ObyekBadanNo: str
    NamaBadan: str
    GrupUsahaID: str
    KlasifikasiID: str
    LokasiID: str
    AlamatBadan: str
    KotaBadan: str
    KecamatanBadan: str
    KelurahanBadan: str
    RWBadan: Optional[int] = None
    RTBadan: Optional[int] = None
    NoTelpBadan: str
    NoFaxBadan: str
    NamaPemilik: str
    NoKTP: str
    Pekerjaan: str
    AlamatPemilik: str
    KotaPemilik: str
    KecamatanPemilik: str
    KelurahanPemilik: str
    RWPemilik: Optional[int] = None
    RTPemilik: Optional[int] = None
    TglPendaftaran: datetime
    TglPengesahan: datetime
    KeteranganBlokir: str
    TglPenghapusan: Optional[datetime] = None
    GroupBlokir: Optional[str] = None
    Insidentil: str
    UserUpd: str
    DateUpd: datetime
    NopolEks: str
    LastSKP: Optional[str] = None
    Jenis: Optional[str] = None
    MerkID: Optional[str] = None
    Tipe: Optional[str] = None
    ThnBuat: Optional[int] = None
    BBMID: Optional[str] = None
    Cylinder: Optional[int] = None
    Rangka: Optional[str] = None
    Mesin: Optional[str] = None
    NoBPKB: Optional[str] = None
    MilikID: Optional[str] = None
    GunaID: Optional[str] = None
    Ke: Optional[int] = None
    Warna: Optional[str] = None
    PlatID: str
    NoSTNKB: Optional[str] = None
    DaftarSTNK: Optional[str] = None
    TglCetakSTNK: Optional[datetime] = None
    TglSTNK: Optional[datetime] = None
    SdSTNK: Optional[datetime] = None
    TglSKP: Optional[datetime] = None
    AwalSKP: Optional[datetime] = None
    AkhirSKP: Optional[datetime] = None
    TglMutasi: Optional[datetime] = None
    TglJualBeli: Optional[datetime] = None
    KodeLokasi: Optional[str] = None
    NomorDaftar: Optional[str] = None
    ModelID: Optional[str] = None
    NoSah1: Optional[str] = None
    TglSah1: Optional[datetime] = None
    NoSah2: Optional[str] = None
    TglSah2: Optional[datetime] = None
    NoSah3: Optional[str] = None
    TglSah3: Optional[datetime] = None
    NoSah4: Optional[str] = None
    TglSah4: Optional[datetime] = None
    LaporJual: Optional[datetime] = None
    NIKPemilik: Optional[str] = None
    NoTelpPemilik: Optional[str] = None
    Putih: Optional[str] = None

class MsWPDataCreate(MsWPDataBase):
    pass

class MsWPDataUpdate(MsWPDataBase):
    pass

class MsWPDataResponse(MsWPDataBase):
    model_config = ConfigDict(from_attributes=True)
