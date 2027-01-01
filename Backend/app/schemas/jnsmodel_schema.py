from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import BaseModel, model_validator, StringConstraints

ModelidValue = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^.{3}$"),
]
ModelValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=30),
]
KatidValue = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1),
]
NonBlank = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class JnsModelCreate(BaseModel):
    modelid: ModelidValue
    model: ModelValue
    katid: KatidValue
    kdranmor: NonBlank
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    @model_validator(mode="after")
    def check_prefix(self):
        if self.modelid[0] != self.katid or self.kdranmor[0] != self.katid:
            raise ValueError("Awalan kode harus sesuai dengan kategori kendaraan.")
        return self


class JnsModelUpdate(BaseModel):
    model: ModelValue | None = None
    katid: KatidValue | None = None
    kdranmor: NonBlank | None = None
    updated_by: Optional[str] = None


class JnsModelResponse(BaseModel):
    modelid: str
    model: str
    katid: str
    kdranmor: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class JnsModelPaginatedResponse(BaseModel):
    total: int
    items: List[JnsModelResponse]
