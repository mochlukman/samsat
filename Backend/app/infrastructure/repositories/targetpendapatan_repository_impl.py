from sqlalchemy.orm import Session

from app.domain.entities.targetpendapatan import TargetPendapatan
from app.domain.repositories.targetpendapatan_repository import (
    TargetPendapatanRepository,
)
from app.infrastructure.orm.models import TargetPendapatan as TargetPendapatanModel


class TargetPendapatanRepositoryImpl(TargetPendapatanRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return (
            self.db.query(TargetPendapatanModel)
            .order_by(TargetPendapatanModel.idtargetd.asc())
            .all()
        )

    def get_by_id(self, idtargetd: int):
        return (
            self.db.query(TargetPendapatanModel)
            .filter(TargetPendapatanModel.idtargetd == idtargetd)
            .first()
        )

    def create(self, target_pendapatan: TargetPendapatan):
        db_target_pendapatan = TargetPendapatanModel(**target_pendapatan.__dict__)
        self.db.add(db_target_pendapatan)
        self.db.commit()
        self.db.refresh(db_target_pendapatan)
        return db_target_pendapatan

    def update(self, idtargetd: int, target_pendapatan: TargetPendapatan):
        db_target_pendapatan = self.get_by_id(idtargetd)
        if not db_target_pendapatan:
            return None

        for key, value in target_pendapatan.__dict__.items():
            if key == "idtargetd":
                continue
            if value is not None:
                setattr(db_target_pendapatan, key, value)

        self.db.commit()
        self.db.refresh(db_target_pendapatan)
        return db_target_pendapatan

    def delete(self, idtargetd: int):
        db_target_pendapatan = self.get_by_id(idtargetd)
        if not db_target_pendapatan:
            return False
        self.db.delete(db_target_pendapatan)
        self.db.commit()
        return True
