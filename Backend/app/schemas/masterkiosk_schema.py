from datetime import datetime
from typing import Annotated, Optional

from pydantic import BaseModel, StringConstraints, model_validator

KodekioskValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^[0-9](?:\.[0-9]{2}){0,2}\.?$"),
]
DatakioskValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200),
]


class KioskRequest(BaseModel):
    @model_validator(mode="after")
    def check_code_level(self):
        if self.kodekiosk and self.level is not None:
            if str(len(self.kodekiosk.rstrip(".").split("."))) != self.level:
                raise ValueError("Jumlah bagian kode tidak sesuai level kiosk.")
        return self


class MasterKioskCreate(KioskRequest):
    kodekiosk: KodekioskValue
    datakiosk: DatakioskValue
    level: str
    status: str
    idparent: Optional[int] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterKioskUpdate(KioskRequest):
    kodekiosk: KodekioskValue | None = None
    datakiosk: DatakioskValue | None = None
    level: Optional[str] = None
    status: Optional[str] = None
    idparent: Optional[int] = None
    updated_by: Optional[str] = None


class MasterKioskResponse(BaseModel):
    idkios: int
    kodekiosk: str
    datakiosk: str
    level: str
    status: str
    idparent: Optional[int]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
