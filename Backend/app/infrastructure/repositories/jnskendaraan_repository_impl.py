from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.infrastructure.repositories.master_checks import merged
from app.core.exceptions import UnprocessableEntityError
from app.domain.entities.jnskendaraan import JnsKendaraan
from app.domain.repositories.jnskendaraan_repository import JnsKendaraanRepository
from app.infrastructure.orm.models import JnsKendaraan as JnsKendaraanModel


class JnsKendaraanRepositoryImpl(JnsKendaraanRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return (
            self.db.query(JnsKendaraanModel)
            .order_by(JnsKendaraanModel.jnskendid.asc())
            .all()
        )

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ):
        query = self.db.query(JnsKendaraanModel)

        if search:
            search = search.strip()
        if search:
            query = query.filter(
                or_(
                    JnsKendaraanModel.jnskend.ilike(f"%{search}%"),
                    JnsKendaraanModel.jnskendid.ilike(f"%{search}%"),
                )
            )

        total = query.order_by(None).count()
        query = query.order_by(JnsKendaraanModel.jnskendid.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, jnskendid: str):
        return (
            self.db.query(JnsKendaraanModel)
            .filter(JnsKendaraanModel.jnskendid == jnskendid)
            .first()
        )

    def create(self, jns_kendaraan: JnsKendaraan):
        db_kendaraan = JnsKendaraanModel(**jns_kendaraan.__dict__)
        self.db.add(db_kendaraan)
        self.db.commit()
        self.db.refresh(db_kendaraan)
        return db_kendaraan

    def update(self, jnskendid: str, jns_kendaraan: JnsKendaraan):
        db_kendaraan = self.get_by_id(jnskendid)
        if not db_kendaraan:
            return None

        record = merged(db_kendaraan, jns_kendaraan)
        if jnskendid[:1] != record.katid:
            raise UnprocessableEntityError({"katid": "Awalan kode tidak sesuai kategori kendaraan."})

        for key, value in jns_kendaraan.__dict__.items():
            if key == "jnskendid":
                continue
            if value is not None:
                setattr(db_kendaraan, key, value)

        self.db.commit()
        self.db.refresh(db_kendaraan)
        return db_kendaraan

    def delete(self, jnskendid: str):
        db_kendaraan = self.get_by_id(jnskendid)
        if not db_kendaraan:
            return False
        self.db.delete(db_kendaraan)
        self.db.commit()
        return True

    def get_by_jnskend_ilike(self, jnskend: str):
        return (
            self.db.query(JnsKendaraanModel)
            .filter(JnsKendaraanModel.jnskend.ilike(f"%{jnskend}%"))
            .order_by(JnsKendaraanModel.jnskendid.asc())
            .all()
        )
