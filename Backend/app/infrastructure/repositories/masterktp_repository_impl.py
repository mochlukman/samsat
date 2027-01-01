from fastapi import HTTPException
from sqlalchemy import or_, func
from sqlalchemy.orm import Session

from app.domain.entities.masterktp import MasterKtp
from app.domain.repositories.masterktp_repository import MasterKtpRepository
from app.infrastructure.orm.models import MasterKtp as MasterKtpModel


class MasterKtpRepositoryImpl(MasterKtpRepository):

    def __init__(self, db: Session, region: int | None = None):
        self.db = db
        self.region = region

    def _query(self):
        query = self.db.query(MasterKtpModel)
        if self.region is not None:
            query = query.filter(MasterKtpModel.idkabkokta == self.region)
        return query

    def get_all(self):
        return self._query().order_by(MasterKtpModel.idktp.asc()).all()

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ):
        query = self._query()

        if search:
            search = search.strip()
        if search:
            query = query.filter(
                or_(
                    MasterKtpModel.nik.ilike(f"%{search}%"),
                    MasterKtpModel.nama.ilike(f"%{search}%"),
                )
            )

        total = query.order_by(None).count()
        query = query.order_by(MasterKtpModel.idktp.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, idktp: int):
        return self._query().filter(MasterKtpModel.idktp == idktp).first()

    def create(self, master_ktp: MasterKtp):
        if self.region is not None and master_ktp.idkabkokta != self.region:
            raise HTTPException(403, "Wilayah KTP tidak sesuai.")
        db_master_ktp = MasterKtpModel(**master_ktp.__dict__)
        self.db.add(db_master_ktp)
        self.db.commit()
        self.db.refresh(db_master_ktp)
        return db_master_ktp

    def update(self, idktp: int, master_ktp: MasterKtp):
        db_master_ktp = self.get_by_id(idktp)
        if not db_master_ktp:
            return None

        if self.region is not None and master_ktp.idkabkokta not in (None, self.region):
            raise HTTPException(403, "Wilayah KTP tidak sesuai.")
        for key, value in master_ktp.__dict__.items():
            if key == "idktp":
                continue
            if value is not None:
                setattr(db_master_ktp, key, value)

        self.db.commit()
        self.db.refresh(db_master_ktp)
        return db_master_ktp

    def delete(self, idktp: int):
        db_master_ktp = self.get_by_id(idktp)
        if not db_master_ktp:
            return False
        self.db.delete(db_master_ktp)
        self.db.commit()
        return True

    def get_by_nik(self, nik: str):
        return self._query().filter(MasterKtpModel.nik == nik).first()
