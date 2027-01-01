from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.domain.entities.masterrt import MasterRt
from app.domain.repositories.masterrt_repository import MasterRtRepository
from app.infrastructure.orm.models import MasterKelurahan, MasterKecamatan, MasterRw
from app.infrastructure.orm.models import MasterRt as MasterRtModel

class MasterRtRepositoryImpl(MasterRtRepository):

    def __init__(self, db: Session, idkabkota: int | None = None):
        self.db = db
        self.idkabkota = idkabkota

    def _query(self):
        query = self.db.query(MasterRtModel)
        if self.idkabkota is None:
            return query
        query = query.join(MasterRw, MasterRw.idrw == MasterRtModel.idrw)
        return (query.join(MasterKelurahan, MasterKelurahan.idkelurahan == MasterRw.idkelurahan)
                .join(MasterKecamatan, MasterKecamatan.idkecamatan == MasterKelurahan.idkecamatan)
                .filter(MasterKecamatan.idkabkota == self.idkabkota))

    def get_all(self):
        return self._query().order_by(MasterRtModel.idrt.asc()).all()

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        idrw: int | None = None,
        search: str | None = None,
    ):
        query = self._query()

        if idrw is not None:
            query = query.filter(MasterRtModel.idrw == idrw)

        if search:
            search = search.strip()
        if search:
            query = query.filter(
                or_(
                    MasterRtModel.kdrt.ilike(f"%{search}%"),
                )
            )

        total = query.order_by(None).count()
        query = query.order_by(MasterRtModel.idrt.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, idrt: int):
        return self._query().filter(MasterRtModel.idrt == idrt).first()

    def create(self, master_rt: MasterRt):
        db_master_rt = MasterRtModel(**master_rt.__dict__)
        self.db.add(db_master_rt)
        self.db.commit()
        self.db.refresh(db_master_rt)
        return db_master_rt

    def update(self, idrt: int, master_rt: MasterRt):
        db_master_rt = self.get_by_id(idrt)
        if not db_master_rt:
            return None

        for key, value in master_rt.__dict__.items():
            if key == "idrt":
                continue
            if value is not None:
                setattr(db_master_rt, key, value)

        self.db.commit()
        self.db.refresh(db_master_rt)
        return db_master_rt

    def delete(self, idrt: int):
        db_master_rt = self.get_by_id(idrt)
        if not db_master_rt:
            return False
        self.db.delete(db_master_rt)
        self.db.commit()
        return True
