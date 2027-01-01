from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class SqlServerAuthResponse(BaseModel):
    # from tblUser & tblGroupUser
    uid: str
    code_group: str
    nama_group: Optional[str] = None
    flag_active: str
    date_exp: datetime
    
    # from MsPegawai
    pegawai_id: Optional[str] = None
    nama: Optional[str] = None
    upt_id: Optional[str] = None
    pegawai_status: Optional[str] = None
    
    # from MsUPT
    upt: Optional[str] = None
    singkat_upt: Optional[str] = None
    upt_status: Optional[str] = None

class UpdatePasswordRequest(BaseModel):
    userid: str
    new_password: str
