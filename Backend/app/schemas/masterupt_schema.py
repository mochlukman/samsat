from datetime import datetime
from typing import Annotated, Optional

from pydantic import BaseModel, StringConstraints

KduptValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^(?:.{1,11}|[0-9]\.[0-9]{2}\.[0-9]{2}\.[0-9]{2}\.(?:[0-9]{2}\.|[0-9]{4}))$"),
]
NmuptValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200),
]
AkrouptValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50),
]


class MasterUptCreate(BaseModel):
    kdupt: KduptValue
    nmupt: NmuptValue
    upt_type: str
    idparent: Optional[int] = None
    kdlevel: Optional[str] = None
    akroupt: AkrouptValue
    alamat: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    telepon: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    idbank: Optional[int] = None
    idkabkota: Optional[int] = None
    kepala: Optional[int] = None
    koordinator: Optional[int] = None
    bendahara: Optional[int] = None
    norekb: Optional[str] = None
    status: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterUptUpdate(BaseModel):
    kdupt: KduptValue | None = None
    nmupt: NmuptValue | None = None
    upt_type: Optional[str] = None
    idparent: Optional[int] = None
    kdlevel: Optional[str] = None
    akroupt: AkrouptValue | None = None
    alamat: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    telepon: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    idbank: Optional[int] = None
    idkabkota: Optional[int] = None
    kepala: Optional[int] = None
    koordinator: Optional[int] = None
    bendahara: Optional[int] = None
    norekb: Optional[str] = None
    status: Optional[str] = None
    updated_by: Optional[str] = None


class MasterUptResponse(BaseModel):
    idupt: int
    idparent: Optional[int]
    kdupt: str
    nmupt: str
    kdlevel: Optional[str]
    upt_type: str
    akroupt: Optional[str]
    alamat: Optional[str]
    telepon: Optional[str]
    idbank: Optional[int]
    idkabkota: Optional[int]
    kepala: Optional[int]
    koordinator: Optional[int]
    bendahara: Optional[int]
    norekb: Optional[str]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
