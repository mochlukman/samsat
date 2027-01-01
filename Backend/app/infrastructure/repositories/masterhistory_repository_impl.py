from sqlalchemy import case, func
from app.core.exceptions import AccessDeniedError
from app.core.normalization import normalize_kdgroup
from sqlalchemy.orm import Session

from app.domain.entities.masterhistory import MasterHistory
from app.domain.repositories.masterhistory_repository import MasterHistoryRepository
from app.infrastructure.orm.models import MasterHistory as MasterHistoryModel


def history_scope(user):
    role = normalize_kdgroup(user.kdgroup)
    if role in {"administrator", "bapenda"}:
        return None
    if role not in {"adminpol", "adminupt"} or not user.idkabkota:
        raise AccessDeniedError()
    return (user.idkabkota, role == "adminupt")


def history_filters(scope, model=MasterHistoryModel):
    if scope is None:
        return ()
    area, outgoing_only = scope
    filters = [model.idkabkokta == area]
    if outgoing_only:
        filters.append(model.kdhist.like("mk%"))
    return filters


class MasterHistoryRepositoryImpl(MasterHistoryRepository):

    def __init__(self, db: Session, scope=None):
        self.scope = scope
        self.db = db

    def get_all(self):
        return self.db.query(MasterHistoryModel).filter(*history_filters(self.scope)).order_by(MasterHistoryModel.idhistory.asc()).all()

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        latest_per_nopol: bool = False,
    ):
        query = self.db.query(MasterHistoryModel).filter(*history_filters(self.scope))
        if latest_per_nopol:
            # Match the frontend format: objekbadanno may already contain a full plate.
            model = MasterHistoryModel
            objek = func.upper(func.regexp_replace(func.coalesce(model.objekbadanno, ""), r"\s+", "", "g"))
            combined = func.upper(func.regexp_replace(
                func.concat(func.coalesce(model.kodepolisi, ""), objek, func.coalesce(model.kodelokasi, "")),
                r"\s+", "", "g",
            ))
            nopol = case((objek.op("~")(r"^[A-Z]+[0-9]+[A-Z0-9]*$"), objek), else_=combined)
            latest_ids = self.db.query(func.max(model.idhistory).label("idhistory")).filter(*history_filters(self.scope)).group_by(nopol).subquery()
            query = query.join(latest_ids, model.idhistory == latest_ids.c.idhistory)
        total = query.order_by(None).count()
        query = query.order_by(MasterHistoryModel.idhistory.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, idhistory: int):
        return (
            self.db.query(MasterHistoryModel).filter(*history_filters(self.scope))
            .filter(MasterHistoryModel.idhistory == idhistory)
            .first()
        )

    def create(self, master_history: MasterHistory):
        db_master_history = MasterHistoryModel(**master_history.__dict__)
        self.db.add(db_master_history)
        self.db.commit()
        self.db.refresh(db_master_history)
        return db_master_history

    def update(self, idhistory: int, master_history: MasterHistory):
        db_master_history = self.get_by_id(idhistory)
        if not db_master_history:
            return None

        for key, value in master_history.__dict__.items():
            if key == "idhistory":
                continue
            if value is not None:
                setattr(db_master_history, key, value)

        self.db.commit()
        self.db.refresh(db_master_history)
        return db_master_history

    def delete(self, idhistory: int):
        db_master_history = self.get_by_id(idhistory)
        if not db_master_history:
            return False
        self.db.delete(db_master_history)
        self.db.commit()
        return True
