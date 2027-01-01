from pydantic import BaseModel, ConfigDict
from decimal import Decimal
from datetime import datetime
from typing import Optional

class MsTarifKompleksBase(BaseModel):
    JenisTarif: str
    NamaTarif: str
    NilaiTarif: Decimal
    Status: str
    UserUpd: str
    DateUpd: datetime
    MerkID: Optional[str] = None
    Tipe: Optional[str] = None
    ThnBuat: Optional[int] = None
    Bobot: Optional[Decimal] = None
    NilaiJual: Optional[Decimal] = None
    BBMID: Optional[str] = None
    Cylinder: Optional[int] = None
    GolBS: Optional[str] = None
    GolUM: Optional[str] = None
    UmumID: Optional[str] = None

class MsTarifKompleksCreate(MsTarifKompleksBase):
    pass

class MsTarifKompleksUpdate(MsTarifKompleksBase):
    pass

class MsTarifKompleksResponse(MsTarifKompleksBase):
    TarifID: int
    
    model_config = ConfigDict(from_attributes=True)
