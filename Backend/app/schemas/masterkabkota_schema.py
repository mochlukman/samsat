from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, StringConstraints

KdkabkotaValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^(?:[0-9]{4}|[0-9]\.[0-9]{2}\.[0-9]{2}\.?)$"),
]


class MasterKabKotaCreate(BaseModel):
    idprovinsi: int
    nmkabkota: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)]
    akronim: str
    ibukota: str
    status: str
    bpkbid: str
    kdkabkota: KdkabkotaValue
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class MasterKabKotaUpdate(BaseModel):
    idprovinsi: Optional[int] = None
    nmkabkota: Annotated[str, StringConstraints(strip_whitespace=True, max_length=50)] | None = None
    akronim: Optional[str] = None
    ibukota: Optional[str] = None
    status: Optional[str] = None
    bpkbid: Optional[str] = None
    kdkabkota: KdkabkotaValue | None = None
    updated_by: Optional[str] = None


class MasterKabKotaResponse(BaseModel):
    idkabkota: int
    idprovinsi: int
    nmkabkota: str
    akronim: Optional[str]
    ibukota: Optional[str]
    status: str
    bpkbid: Optional[str]
    kdkabkota: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterKabKotaPaginatedResponse(BaseModel):
    total: int
    items: List[MasterKabKotaResponse]
