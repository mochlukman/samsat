from sqlalchemy.orm import Session

from app.domain.entities.masterbendahara import MasterBendahara
from app.domain.repositories.masterbendahara_repository import MasterBendaharaRepository
from app.infrastructure.orm.models import MasterBendahara as MasterBendaharaModel
from app.infrastructure.orm.models import MasterPegawai as MasterPegawaiModel


class MasterBendaharaRepositoryImpl(MasterBendaharaRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return self.db.query(MasterBendaharaModel).order_by(MasterBendaharaModel.idbend.asc()).all()

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 200,
        search_key: str | None = None,
        search_value: str | None = None,
    ):
        query = self.db.query(MasterBendaharaModel)

        if search_key and search_value:
            search_key = search_key.strip()
            search_value = search_value.strip()
            if hasattr(MasterBendaharaModel, search_key):
                column = getattr(MasterBendaharaModel, search_key)
                query = query.filter(column.ilike(f"%{search_value}%"))

        total = query.order_by(None).count()
        query = query.order_by(MasterBendaharaModel.idbend.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, idbend: int):
        return self.db.query(MasterBendaharaModel).filter(MasterBendaharaModel.idbend == idbend).first()

    def get_with_pegawai_by_idupt(self, idupt: int):
        rows = (
            self.db.query(
                MasterBendaharaModel,
                MasterPegawaiModel.idupt.label("idupt"),
                MasterPegawaiModel.nip.label("pegawai_nip"),
                MasterPegawaiModel.nik.label("pegawai_nik"),
                MasterPegawaiModel.nama.label("pegawai_nama"),
                MasterPegawaiModel.status.label("pegawai_status"),
                MasterPegawaiModel.jabatan.label("pegawai_jabatan"),
                MasterPegawaiModel.pangkat.label("pegawai_pangkat"),
                MasterPegawaiModel.golongan.label("pegawai_golongan"),
                MasterPegawaiModel.uid.label("pegawai_uid"),
                MasterPegawaiModel.telepon.label("pegawai_telepon"),
            )
            .join(
                MasterPegawaiModel,
                MasterPegawaiModel.idpegawai == MasterBendaharaModel.idpegawai,
            )
            .filter(MasterPegawaiModel.idupt == idupt)
            .order_by(MasterBendaharaModel.idbend.asc())
            .all()
        )

        items = []
        for row in rows:
            bendahara = row[0]
            bendahara_data = {
                column.name: getattr(bendahara, column.name)
                for column in MasterBendaharaModel.__table__.columns
            }
            items.append(
                {
                    **bendahara_data,
                    "idupt": row.idupt,
                    "pegawai_nip": row.pegawai_nip,
                    "pegawai_nik": row.pegawai_nik,
                    "pegawai_nama": row.pegawai_nama,
                    "pegawai_status": row.pegawai_status,
                    "pegawai_jabatan": row.pegawai_jabatan,
                    "pegawai_pangkat": row.pegawai_pangkat,
                    "pegawai_golongan": row.pegawai_golongan,
                    "pegawai_uid": row.pegawai_uid,
                    "pegawai_telepon": row.pegawai_telepon,
                }
            )
        return items

    def create(self, master_bendahara: MasterBendahara):
        db_master_bendahara = MasterBendaharaModel(**master_bendahara.__dict__)
        self.db.add(db_master_bendahara)
        self.db.commit()
        self.db.refresh(db_master_bendahara)
        return db_master_bendahara

    def update(self, idbend: int, master_bendahara: MasterBendahara):
        db_master_bendahara = self.get_by_id(idbend)
        if not db_master_bendahara:
            return None

        for key, value in master_bendahara.__dict__.items():
            if key == "idbend":
                continue
            if value is not None:
                setattr(db_master_bendahara, key, value)

        self.db.commit()
        self.db.refresh(db_master_bendahara)
        return db_master_bendahara

    def delete(self, idbend: int):
        db_master_bendahara = self.get_by_id(idbend)
        if not db_master_bendahara:
            return False
        self.db.delete(db_master_bendahara)
        self.db.commit()
        return True
