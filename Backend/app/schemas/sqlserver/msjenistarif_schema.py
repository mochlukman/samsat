from pydantic import BaseModel, ConfigDict

class MsJenisTarifBase(BaseModel):
    JenisTarif: str
    NamaTarif: str
    Owner: str
    Jenis: str
    MTGKEY: str

class MsJenisTarifCreate(MsJenisTarifBase):
    pass

class MsJenisTarifUpdate(MsJenisTarifBase):
    pass

class MsJenisTarifResponse(MsJenisTarifBase):
    model_config = ConfigDict(from_attributes=True)
