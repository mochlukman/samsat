from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.domain.entities.masterrw import MasterRw
from app.domain.repositories.masterrw_repository import MasterRwRepository
from app.infrastructure.orm.models import MasterKelurahan, MasterKecamatan
from app.infrastructure.orm.models import MasterRw as MasterRwModel

class MasterRwRepositoryImpl(MasterRwRepository):

    def __init__(self, db: Session, idkabkota: int | None = None):
        self.db = db
        self.idkabkota = idkabkota

    def _query(self):
        query = self.db.query(MasterRwModel)
        if self.idkabkota is None:
            return query
        return (query.join(MasterKelurahan, MasterKelurahan.idkelurahan == MasterRwModel.idkelurahan)
                .join(MasterKecamatan, MasterKecamatan.idkecamatan == MasterKelurahan.idkecamatan)
                .filter(MasterKecamatan.idkabkota == self.idkabkota))

    def get_all(self):
        return self._query().order_by(MasterRwModel.idrw.asc()).all()

    def get_all_by_idkelurahan(self, idkelurahan: int):
        return (
            self._query()
            .filter(MasterRwModel.idkelurahan == idkelurahan)
            .order_by(MasterRwModel.idrw.asc())
            .all()
        )

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        idkelurahan: int | None = None,
        search: str | None = None,
    ):
        query = self._query()

        if idkelurahan is not None:
            query = query.filter(MasterRwModel.idkelurahan == idkelurahan)

        if search:
            search = search.strip()
        if search:
            query = query.filter(
                or_(
                    MasterRwModel.kdrw.ilike(f"%{search}%"),
                    MasterRwModel.alamat.ilike(f"%{search}%"),
                )
            )

        total = query.order_by(None).count()
        query = query.order_by(MasterRwModel.idrw.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, idrw: int):
        return self._query().filter(MasterRwModel.idrw == idrw).first()

    def create(self, master_rw: MasterRw):
        db_master_rw = MasterRwModel(**master_rw.__dict__)
        self.db.add(db_master_rw)
        self.db.commit()
        self.db.refresh(db_master_rw)
        return db_master_rw

    def update(self, idrw: int, master_rw: MasterRw):
        db_master_rw = self.get_by_id(idrw)
        if not db_master_rw:
            return None

        for key, value in master_rw.__dict__.items():
            if key == "idrw":
                continue
            if value is not None:
                setattr(db_master_rw, key, value)

        self.db.commit()
        self.db.refresh(db_master_rw)
        return db_master_rw

    def delete(self, idrw: int):
        db_master_rw = self.get_by_id(idrw)
        if not db_master_rw:
            return False
        self.db.delete(db_master_rw)
        self.db.commit()
        return True
