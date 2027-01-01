from datetime import datetime
from typing import Annotated, Optional

from pydantic import BaseModel, StringConstraints

KodebankValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5),
]
NamabankValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30),
]
CabangbankValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50),
]


class MasterBankCreate(BaseModel):
    kodebank: KodebankValue
    namabank: NamabankValue
    akronimbank: Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)] | None = None
    cabangbank: CabangbankValue
    alamatbank: Annotated[str, StringConstraints(strip_whitespace=True, max_length=5)] | None = None
    status: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterBankUpdate(BaseModel):
    kodebank: KodebankValue | None = None
    namabank: NamabankValue | None = None
    akronimbank: Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)] | None = None
    cabangbank: CabangbankValue | None = None
    alamatbank: Annotated[str, StringConstraints(strip_whitespace=True, max_length=5)] | None = None
    status: Optional[str] = None
    updated_by: Optional[str] = None


class MasterBankResponse(BaseModel):
    idbank: int
    kodebank: str
    namabank: str
    akronimbank: Optional[str]
    cabangbank: Optional[str]
    alamatbank: Optional[str]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
