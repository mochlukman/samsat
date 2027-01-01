from sqlalchemy.orm import Session
from typing import Optional
from app.domain.repositories.sqlserver.tbluser_repository import TblUserRepository, TblUser
from app.infrastructure.orm.sqlserver_models import TblUserModel

from sqlalchemy import text
import os

class TblUserRepositoryImpl(TblUserRepository):
    def __init__(self, db: Session):
        self.db = db
        self._db_name = os.environ.get("SQLSERVER_DB_NAME", "esamsat_malut_20260303120100")

    def get_by_uid(self, uid: str) -> Optional[TblUser]:
        db = self._db_name
        query = text(f"""
            SELECT 
                u.UID,
                u.code_group,
                u.password,
                u.flag_active,
                u.date_exp,
                u.UserUpd,
                u.DateUpd,
                g.nama_group,
                p.PegawaiID,
                p.Nama,
                p.UPTID,
                p.Status AS PegawaiStatus,
                upt.UPT,
                upt.SingkatUPT,
                upt.Status AS UPTStatus
            FROM {db}.dbo.tblUser u
            LEFT JOIN {db}.dbo.tblGroupUser g ON u.code_group = g.code_group
            LEFT JOIN {db}.dbo.MsPegawai p ON u.UID = p.UID
            LEFT JOIN {db}.dbo.MsUPT upt ON p.UPTID = upt.UPTID
            WHERE u.UID = :uid
        """)
        
        row = self.db.execute(query, {"uid": uid}).mappings().first()
        if not row:
            return None
            
        return TblUser(**row)

    def update_password(self, uid: str, password: str) -> None:
        db = self._db_name
        query = text(f"""
            UPDATE {db}.dbo.tblUser
            SET password = :password, DateUpd = GETDATE(), UserUpd = :uid
            WHERE UID = :uid
        """)
        self.db.execute(query, {"password": password, "uid": uid})
        self.db.commit()
