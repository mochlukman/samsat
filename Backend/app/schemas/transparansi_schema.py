from pydantic import BaseModel


class MasterWpTotalObjekPajakResponse(BaseModel):
    total_objek_pajak: int


class MasterWpObjekPajakByKabKotaResponse(BaseModel):
    idkabkota: int
    objek_pajak: int


class TransparansiDataPublikItem(BaseModel):
    idkabkota: int
    nmkabkota: str
    objek_pajak: int
    persen: float


class TransparansiDataPublikResponse(BaseModel):
    total_kabkota: int
    total_objek_pajak: int
    items: list[TransparansiDataPublikItem]

