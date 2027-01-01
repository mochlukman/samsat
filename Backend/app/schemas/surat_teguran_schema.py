from pydantic import BaseModel


class SuratTeguranSearchItemDTO(BaseModel):
    objekbadanno: str
    pemilik: str
    jenis: str | None = None
    skp: int
    status: str = "Teguran"
    surat: int = 0