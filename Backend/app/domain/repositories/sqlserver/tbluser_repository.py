from abc import ABC, abstractmethod
from typing import Optional
from dataclasses import dataclass
from datetime import datetime

@dataclass
class TblUser:
    UID: str
    code_group: str
    password: str
    flag_active: str
    date_exp: datetime
    UserUpd: str
    DateUpd: datetime
    # Joined from tblGroupUser
    nama_group: Optional[str] = None
    # Joined from MsPegawai
    PegawaiID: Optional[str] = None
    Nama: Optional[str] = None
    UPTID: Optional[str] = None
    PegawaiStatus: Optional[str] = None
    # Joined from MsUPT
    UPT: Optional[str] = None
    SingkatUPT: Optional[str] = None
    UPTStatus: Optional[str] = None

class TblUserRepository(ABC):
    @abstractmethod
    def get_by_uid(self, uid: str) -> Optional[TblUser]:
        pass

    @abstractmethod
    def update_password(self, uid: str, password: str) -> None:
        pass
