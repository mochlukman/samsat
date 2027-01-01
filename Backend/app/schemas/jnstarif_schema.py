from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, StringConstraints


class JnsTarifCreate(BaseModel):
    kdjnstarif: Annotated[str, StringConstraints(strip_whitespace=True, max_length=3)]
    nmjnstarif: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]
    idupt: int
    jnskendid: Optional[str] = None
    idrekd: Optional[int] = None
    status: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class JnsTarifUpdate(BaseModel):
    nmjnstarif: Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None = None
    idupt: Optional[int] = None
    jnskendid: Optional[str] = None
    idrekd: Optional[int] = None
    status: Optional[str] = None
    updated_by: Optional[str] = None


class JnsTarifResponse(BaseModel):
    kdjnstarif: str
    nmjnstarif: str
    idupt: int
    jnskendid: Optional[str]
    idrekd: Optional[int]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class JnsTarifPaginatedResponse(BaseModel):
    total: int
    items: List[JnsTarifResponse]
