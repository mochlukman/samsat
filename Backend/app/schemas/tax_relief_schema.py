from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


TaxComponentCode = Literal["PKB", "BBNKB", "SWDKLLJ", "STNK", "TNKB"]
ChargeType = Literal["PRINCIPAL", "PENALTY"]
ReliefType = Literal["DISCOUNT_PERCENT", "DISCOUNT_AMOUNT", "WAIVE"]


class TaxReliefRuleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    component_code: TaxComponentCode
    charge_type: ChargeType
    relief_type: ReliefType
    relief_value: Decimal = Field(ge=0, max_digits=18, decimal_places=2)
    priority: int = 100
    active: bool = True
    created_by: str | None = Field(default=None, max_length=50)

    @model_validator(mode="after")
    def validate_percent(self):
        if self.relief_type == "DISCOUNT_PERCENT" and self.relief_value > 100:
            raise ValueError("Discount percentage must not exceed 100")
        return self


class TaxReliefRuleUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    component_code: TaxComponentCode | None = None
    charge_type: ChargeType | None = None
    relief_type: ReliefType | None = None
    relief_value: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    priority: int | None = None
    active: bool | None = None
    updated_by: str | None = Field(default=None, max_length=50)

    @model_validator(mode="after")
    def reject_null_required_fields(self):
        required_fields = {
            "component_code",
            "charge_type",
            "relief_type",
            "relief_value",
            "priority",
            "active",
        }
        if any(
            field in self.model_fields_set and getattr(self, field) is None
            for field in required_fields
        ):
            raise ValueError("Rule fields cannot be null")
        return self


class TaxReliefRuleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    program_id: int
    component_code: TaxComponentCode
    charge_type: ChargeType
    relief_type: ReliefType
    relief_value: Decimal
    priority: int
    active: bool
    created_at: datetime
    created_by: str | None
    updated_at: datetime
    updated_by: str | None


class TaxReliefProgramCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=150)
    description: str | None = None
    start_date: date
    end_date: date
    active: bool = True
    priority: int = 100
    allow_stacking: bool = False
    created_by: str | None = Field(default=None, max_length=50)

    @model_validator(mode="after")
    def validate_date_range(self):
        if self.start_date > self.end_date:
            raise ValueError("Program start date must not be after end date")
        return self


class TaxReliefProgramUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str | None = Field(default=None, min_length=1, max_length=50)
    name: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = None
    start_date: date | None = None
    end_date: date | None = None
    active: bool | None = None
    priority: int | None = None
    allow_stacking: bool | None = None
    updated_by: str | None = Field(default=None, max_length=50)

    @model_validator(mode="after")
    def reject_null_required_fields(self):
        required_fields = {
            "code",
            "name",
            "start_date",
            "end_date",
            "active",
            "priority",
            "allow_stacking",
        }
        if any(
            field in self.model_fields_set and getattr(self, field) is None
            for field in required_fields
        ):
            raise ValueError("Program fields cannot be null")
        return self

    @model_validator(mode="after")
    def validate_date_range(self):
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.start_date > self.end_date
        ):
            raise ValueError("Program start date must not be after end date")
        return self


class TaxReliefProgramResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    description: str | None
    start_date: date
    end_date: date
    active: bool
    priority: int
    allow_stacking: bool
    created_at: datetime
    created_by: str | None
    updated_at: datetime
    updated_by: str | None
    rules: list[TaxReliefRuleResponse] = Field(default_factory=list)