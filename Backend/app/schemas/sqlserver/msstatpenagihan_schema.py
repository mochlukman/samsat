from pydantic import BaseModel, ConfigDict
from typing import Optional

class MsStatPenagihanBase(BaseModel):
    StatPenagihanID: str
    StatPenagihan: str
    StatSingkat: str
    GetReward: int

class MsStatPenagihanCreate(MsStatPenagihanBase):
    pass

class MsStatPenagihanUpdate(BaseModel):
    StatPenagihan: Optional[str] = None
    StatSingkat: Optional[str] = None
    GetReward: Optional[int] = None

class MsStatPenagihanResponse(MsStatPenagihanBase):
    model_config = ConfigDict(from_attributes=True)
