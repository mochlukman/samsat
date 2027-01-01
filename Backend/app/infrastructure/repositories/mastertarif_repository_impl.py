from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.infrastructure.repositories.master_checks import check_vehicle_tariff, merged
from app.domain.entities.mastertarif import MasterTarif
from app.domain.repositories.mastertarif_repository import MasterTarifRepository
from app.infrastructure.orm.models import JnsTarif as JnsTarifModel
from app.infrastructure.orm.models import MasterTarif as MasterTarifModel


class MasterTarifRepositoryImpl(MasterTarifRepository):

    def __init__(self, db: Session):
        self.db = db

    def _apply_search(self, query, search: str | None):
        if search is None:
            return query

        search = search.strip()
        if not search:
            return query

        pattern = f"%{search}%"
        return query.filter(
            or_(
                MasterTarifModel.kdjnstarif.ilike(pattern),
                MasterTarifModel.namatarif.ilike(pattern),
                MasterTarifModel.tipe.ilike(pattern),
                MasterTarifModel.kodebbm.ilike(pattern),
                MasterTarifModel.golbs.ilike(pattern),
                MasterTarifModel.golum.ilike(pattern),
                MasterTarifModel.kdumum.ilike(pattern),
            )
        )

    def get_all(
        self,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
        idrekd: int | None = None,
    ):
        _, items = self.get_paginated(
            page=page,
            limit=limit,
            search=search,
            idrekd=idrekd,
        )
        return items

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
        idrekd: int | None = None,
    ):
        query = self.db.query(MasterTarifModel)
        if idrekd is not None:
            query = query.join(
                JnsTarifModel,
                JnsTarifModel.kdjnstarif == MasterTarifModel.kdjnstarif,
            ).filter(JnsTarifModel.idrekd == idrekd)
        query = self._apply_search(query, search)
        total = query.order_by(None).count()
        query = query.order_by(MasterTarifModel.idtarif.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, idtarif: int):
        return (
            self.db.query(MasterTarifModel)
            .filter(MasterTarifModel.idtarif == idtarif)
            .first()
        )

    def create(self, master_tarif: MasterTarif):
        check_vehicle_tariff(self.db, master_tarif)

        db_master_tarif = MasterTarifModel(**master_tarif.__dict__)
        self.db.add(db_master_tarif)
        self.db.commit()
        self.db.refresh(db_master_tarif)
        return db_master_tarif

    def update(self, idtarif: int, master_tarif: MasterTarif):
        db_master_tarif = self.get_by_id(idtarif)
        if not db_master_tarif:
            return None

        check_vehicle_tariff(self.db, merged(db_master_tarif, master_tarif))

        for key, value in master_tarif.__dict__.items():
            if key == "idtarif":
                continue
            if value is not None:
                setattr(db_master_tarif, key, value)

        self.db.commit()
        self.db.refresh(db_master_tarif)
        return db_master_tarif

    def delete(self, idtarif: int):
        db_master_tarif = self.get_by_id(idtarif)
        if not db_master_tarif:
            return False
        self.db.delete(db_master_tarif)
        self.db.commit()
        return True
