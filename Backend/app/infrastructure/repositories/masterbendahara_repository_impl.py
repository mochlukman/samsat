from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.entities.masterbendahara import MasterBendahara
from app.domain.repositories.masterbendahara_repository import MasterBendaharaRepository
from app.infrastructure.orm.models import MasterBendahara as MasterBendaharaModel
from app.infrastructure.orm.models import MasterPegawai as MasterPegawaiModel
from app.infrastructure.orm.models import MasterBank, MasterUpt


class MasterBendaharaRepositoryImpl(MasterBendaharaRepository):

    def __init__(self, db: Session, idupt: int | None = None, *, own_only=False):
        self.own_only = own_only
        self.db = db
        self.idupt = idupt

    def _query(self):
        query = self.db.query(MasterBendaharaModel)
        if self.idupt is not None:
            query = query.filter(MasterBendaharaModel.idpegawai.in_(
                select(MasterPegawaiModel.idpegawai).where(self._allowed_upt())
            ))
        return query

    def _allowed_upt(self):
        if self.own_only:
            return MasterPegawaiModel.idupt == self.idupt
        return (MasterPegawaiModel.idupt == self.idupt) | MasterPegawaiModel.idupt.in_(
            select(MasterUpt.idupt).where(MasterUpt.koordinator == self.idupt)
        )

    def employee_lookup(self, *, include_candidates: bool):
        employees = self.db.query(
            MasterPegawaiModel.idpegawai, MasterPegawaiModel.idupt,
            MasterPegawaiModel.nip, MasterPegawaiModel.nama, MasterPegawaiModel.status,
        )
        if self.idupt is not None:
            employees = employees.filter(self._allowed_upt())
        if not include_candidates:
            assigned = self._query().with_entities(MasterBendaharaModel.idpegawai)
            employees = employees.filter(MasterPegawaiModel.idpegawai.in_(assigned))
        return employees.order_by(MasterPegawaiModel.nama).all()

    def get_all(self):
        return self._query().order_by(MasterBendaharaModel.idbend.asc()).all()

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 200,
        search_key: str | None = None,
        search_value: str | None = None,
    ):
        query = self._query()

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
        return self._query().filter(MasterBendaharaModel.idbend == idbend).first()

    def get_with_pegawai_by_idupt(self, idupt: int):
        query = (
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
        )
        if self.idupt is not None:
            query = query.filter(self._allowed_upt())
        rows = query.all()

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

    def _validate_references(self, record: MasterBendahara):
        if record.idbank is not None:
            bank = self.db.get(MasterBank, record.idbank)
            if not bank or bank.status != "1":
                raise ValueError("Pilih bank yang aktif.")
        if record.koordinator is not None and not self.get_by_id(record.koordinator):
            raise ValueError("Koordinator bendahara tidak tersedia.")

    def create(self, master_bendahara: MasterBendahara):
        self._validate_references(master_bendahara)
        employee = self.db.query(MasterPegawaiModel).join(
            MasterUpt, MasterUpt.idupt == MasterPegawaiModel.idupt
        ).filter(
            MasterPegawaiModel.idpegawai == master_bendahara.idpegawai,
            MasterPegawaiModel.status == "1",
            MasterUpt.status == "1",
        )
        if self.idupt is not None:
            employee = employee.filter(self._allowed_upt())
        # Serialize registrations for the same employee before checking for duplicates.
        person = employee.with_for_update(of=MasterPegawaiModel).first()
        if not person:
            raise ValueError("Pilih pegawai aktif dari UPT aktif yang tersedia.")
        if self.db.query(MasterBendaharaModel).filter_by(idpegawai=master_bendahara.idpegawai).first():
            raise ValueError("Pegawai sudah terdaftar sebagai bendahara.")
        db_record = MasterBendaharaModel(**master_bendahara.__dict__)
        for field in ("jabatan", "pangkat", "uid", "telepon"):
            if getattr(db_record, field) is None:
                setattr(db_record, field, getattr(person, field))
        self.db.add(db_record)
        self.db.commit()
        self.db.refresh(db_record)
        return db_record

    def update(
        self, idbend: int, master_bendahara: MasterBendahara, *, clear_coordinator: bool = False
    ):
        db_master_bendahara = self.get_by_id(idbend)
        if not db_master_bendahara:
            return None

        if master_bendahara.idpegawai not in (None, db_master_bendahara.idpegawai):
            raise ValueError("Pegawai bendahara tidak dapat diubah.")
        self._validate_references(master_bendahara)
        if clear_coordinator:
            db_master_bendahara.koordinator = None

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
