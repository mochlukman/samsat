from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.infrastructure.repositories.master_id import allocate_master_id

from app.domain.entities.masterpegawai import MasterPegawai
from app.domain.repositories.masterpegawai_repository import MasterPegawaiRepository
from app.infrastructure.orm.models import MasterPegawai as MasterPegawaiModel


class MasterPegawaiRepositoryImpl(MasterPegawaiRepository):

    def __init__(self, db: Session, region: int | None = None):
        self.db = db
        self.region = region

    def _query(self):
        query = self.db.query(MasterPegawaiModel)
        if self.region is not None:
            query = query.filter(MasterPegawaiModel.idupt == self.region)
        return query

    def get_all(self, page: int = 1, limit: int = 20, search: str | None = None):
        query = self._query()

        if search is not None:
            search = search.strip()
            if search:
                pattern = f"%{search}%"
                query = query.filter(
                    or_(
                        MasterPegawaiModel.nip.ilike(pattern),
                        MasterPegawaiModel.nik.ilike(pattern) if self.region is None else False,
                        MasterPegawaiModel.nama.ilike(pattern),
                        MasterPegawaiModel.jabatan.ilike(pattern),
                    )
                )

        return (
            query.order_by(MasterPegawaiModel.idpegawai.asc())
            .offset((page - 1) * limit)
            .limit(limit)
            .all()
        )

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
        idupt: int | None = None,
        status: str | None = None,
    ):
        query = self._query()
        if idupt is not None:
            query = query.filter(MasterPegawaiModel.idupt == idupt)
        if status:
            query = query.filter(MasterPegawaiModel.status == status)
        if search:
            search = search.strip()
            if search:
                pattern = f"%{search}%"
                query = query.filter(
                    or_(
                        MasterPegawaiModel.nip.ilike(pattern),
                        MasterPegawaiModel.nik.ilike(pattern) if self.region is None else False,
                        MasterPegawaiModel.nama.ilike(pattern),
                        MasterPegawaiModel.jabatan.ilike(pattern),
                    )
                )
        total = query.order_by(None).count()
        items = (
            query.order_by(MasterPegawaiModel.idpegawai.asc())
            .offset((page - 1) * limit)
            .limit(limit)
            .all()
        )
        return total, items

    def get_by_id(self, idpegawai: int):
        return (
            self._query()
            .filter(MasterPegawaiModel.idpegawai == idpegawai)
            .first()
        )

    def create(self, master_pegawai: MasterPegawai):
        db_record = MasterPegawaiModel(**master_pegawai.__dict__)
        self.db.add(db_record)
        self.db.commit()
        self.db.refresh(db_record)
        return db_record

    def update(self, idpegawai: int, master_pegawai: MasterPegawai):
        db_record = self.get_by_id(idpegawai)
        if not db_record:
            return None

        for key, value in master_pegawai.__dict__.items():
            if key == "idpegawai":
                continue
            if value is not None:
                setattr(db_record, key, value)

        self.db.commit()
        self.db.refresh(db_record)
        return db_record

    def delete(self, idpegawai: int):
        db_record = self.get_by_id(idpegawai)
        if not db_record:
            return False
        self.db.delete(db_record)
        self.db.commit()
        return True
