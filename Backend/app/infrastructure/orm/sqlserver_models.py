import os
from sqlalchemy import Column, String, DateTime
from sqlalchemy.sql import func
from app.core.database import SqlBase

_db_name = os.environ.get("SQLSERVER_DB_NAME", "esamsat_malut_20260303120100")

class TblUserModel(SqlBase):
    __tablename__ = "tblUser"
    __table_args__ = {"schema": f"{_db_name}.dbo"}

    UID = Column(String(15), primary_key=True)
    code_group = Column(String(10), nullable=False, default="")
    password = Column(String(128), nullable=False, default="")
    flag_active = Column(String(1), nullable=False, default="")
    date_exp = Column(DateTime, nullable=False, server_default=func.getdate())
    UserUpd = Column(String(20), nullable=False)
    DateUpd = Column(DateTime, nullable=False, server_default=func.getdate())
