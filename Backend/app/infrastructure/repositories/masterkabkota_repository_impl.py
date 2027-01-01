from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.infrastructure.repositories.master_checks import check_area_status
from app.infrastructure.orm.models import MasterKecamatan
from app.domain.entities.masterkabkota import MasterKabKota
from app.domain.repositories.masterkabkota_repository import MasterKabKotaRepository
from app.infrastructure.orm.models import MasterKabKota as MasterKabKotaModel


class MasterKabKotaRepositoryImpl(MasterKabKotaRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return (
            self.db.query(MasterKabKotaModel)
            .order_by(MasterKabKotaModel.idkabkota.asc())
            .all()
        )

    def get_all_by_province(self, idprovinsi: int):
        return (
            self.db.query(MasterKabKotaModel)
            .filter(MasterKabKotaModel.idprovinsi == idprovinsi)
            .order_by(MasterKabKotaModel.idkabkota.asc())
            .all()
        )

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ):
        query = self.db.query(MasterKabKotaModel)

        if search:
            search = search.strip()
        if search:
            query = query.filter(
                or_(
                    MasterKabKotaModel.nmkabkota.ilike(f"%{search}%"),
                    MasterKabKotaModel.kdkabkota.ilike(f"%{search}%"),
                    MasterKabKotaModel.akronim.ilike(f"%{search}%"),
                    MasterKabKotaModel.ibukota.ilike(f"%{search}%"),
                    MasterKabKotaModel.bpkbid.ilike(f"%{search}%"),
                )
            )

        total = query.order_by(None).count()
        query = query.order_by(MasterKabKotaModel.idkabkota.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, idkabkota: int):
        return (
            self.db.query(MasterKabKotaModel)
            .filter(MasterKabKotaModel.idkabkota == idkabkota)
            .first()
        )

    def create(self, master_kabkota: MasterKabKota):
        db_master_kabkota = MasterKabKotaModel(**master_kabkota.__dict__)
        self.db.add(db_master_kabkota)
        self.db.commit()
        self.db.refresh(db_master_kabkota)
        return db_master_kabkota

    def update(self, idkabkota: int, master_kabkota: MasterKabKota):
        db_master_kabkota = self.get_by_id(idkabkota)
        if not db_master_kabkota:
            return None

        check_area_status(self.db, db_master_kabkota, master_kabkota.status, idkabkota, MasterKecamatan.idkabkota)

        for key, value in master_kabkota.__dict__.items():
            if key == "idkabkota":
                continue
            if value is not None:
                setattr(db_master_kabkota, key, value)

        self.db.commit()
        self.db.refresh(db_master_kabkota)
        return db_master_kabkota

    def delete(self, idkabkota: int):
        db_master_kabkota = self.get_by_id(idkabkota)
        if not db_master_kabkota:
            return False
        self.db.delete(db_master_kabkota)
        self.db.commit()
        return True

    def get_by_bpkbid(self, bpkbid):
        return (
            self.db.query(MasterKabKotaModel)
            .filter(MasterKabKotaModel.bpkbid == bpkbid)
            .first()
        )

    def get_by_nmkabkota(self, nmkabkota: str):
        return (
            self.db.query(MasterKabKotaModel)
            .filter(MasterKabKotaModel.nmkabkota.ilike(f"%{nmkabkota}"))
            .first()
        )
