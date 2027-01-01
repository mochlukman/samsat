from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, Field, model_validator

from app.core.master_validation import check_tariff


class MasterTarifCreate(BaseModel):
    kdjnstarif: str
    namatarif: Optional[str] = None
    nilaitarif: Optional[Decimal] = Field(None, max_digits=18, decimal_places=2)
    status: Optional[str] = None
    idmerk: Optional[int] = None
    tipe: Optional[str] = None
    thnbuat: Optional[int] = None
    bobot: Optional[Decimal] = Field(None, max_digits=18, decimal_places=4)
    nilaijual: Optional[Decimal] = Field(None, max_digits=18, decimal_places=2)
    kodebbm: Optional[str] = None
    cylinder: Optional[int] = None
    golbs: Optional[str] = None
    golum: Optional[str] = None
    kdumum: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None

    @model_validator(mode="after")
    def validate_amounts(self):
        # The repository also verifies the account when all vehicle fields are omitted.
        vehicle = any(v is not None for v in (self.tipe, self.thnbuat, self.bobot, self.nilaijual))
        check_tariff(self, vehicle=vehicle)
        return self


class MasterTarifUpdate(BaseModel):
    kdjnstarif: Optional[str] = None
    namatarif: Optional[str] = None
    nilaitarif: Optional[Decimal] = Field(None, max_digits=18, decimal_places=2)
    status: Optional[str] = None
    idmerk: Optional[int] = None
    tipe: Optional[str] = None
    thnbuat: Optional[int] = None
    bobot: Optional[Decimal] = Field(None, max_digits=18, decimal_places=4)
    nilaijual: Optional[Decimal] = Field(None, max_digits=18, decimal_places=2)
    kodebbm: Optional[str] = None
    cylinder: Optional[int] = None
    golbs: Optional[str] = None
    golum: Optional[str] = None
    kdumum: Optional[str] = None
    updated_by: Optional[str] = None


class MasterTarifResponse(BaseModel):
    idtarif: int
    kdjnstarif: str
    namatarif: Optional[str]
    nilaitarif: Optional[Decimal]
    status: Optional[str]
    idmerk: Optional[int]
    tipe: Optional[str]
    thnbuat: Optional[int]
    bobot: Optional[Decimal]
    nilaijual: Optional[Decimal]
    kodebbm: Optional[str]
    cylinder: Optional[int]
    golbs: Optional[str]
    golum: Optional[str]
    kdumum: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class MasterTarifPaginatedResponse(BaseModel):
    total: int
    items: List[MasterTarifResponse]
