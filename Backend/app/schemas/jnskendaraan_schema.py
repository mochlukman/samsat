from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, model_validator, StringConstraints

JnskendidValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^.{3}$"),
]
JnskendValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30),
]
KatidValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1),
]


class JnsKendaraanCreate(BaseModel):
    jnskendid: JnskendidValue
    jnskend: JnskendValue
    katid: KatidValue
    jnsjrid: Optional[str] = None
    golpjr: Optional[int] = None
    golujr: Optional[int] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    @model_validator(mode="after")
    def check_prefix(self):
        if self.jnskendid[0] != self.katid:
            raise ValueError("Awalan kode harus sesuai dengan kategori kendaraan.")
        return self


class JnsKendaraanUpdate(BaseModel):
    jnskend: JnskendValue | None = None
    katid: KatidValue | None = None
    jnsjrid: Optional[str] = None
    golpjr: Optional[int] = None
    golujr: Optional[int] = None
    updated_by: Optional[str] = None


class JnsKendaraanResponse(BaseModel):
    jnskendid: str
    jnskend: str
    katid: str
    jnsjrid: Optional[str]
    golpjr: Optional[int]
    golujr: Optional[int]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class JnsKendaraanPaginatedResponse(BaseModel):
    total: int
    items: List[JnsKendaraanResponse]
