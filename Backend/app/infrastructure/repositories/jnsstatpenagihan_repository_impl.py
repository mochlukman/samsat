from sqlalchemy.orm import Session

from app.domain.entities.jnsstatpenagihan import JnsStatPenagihan
from app.domain.repositories.jnsstatpenagihan_repository import JnsStatPenagihanRepository
from app.infrastructure.orm.models import JnsStatPenagihan as JnsStatPenagihanModel


class JnsStatPenagihanRepositoryImpl(JnsStatPenagihanRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return (
            self.db.query(JnsStatPenagihanModel)
            .order_by(JnsStatPenagihanModel.kdststagih.asc())
            .all()
        )

    def get_by_id(self, kdststagih: str):
        return (
            self.db.query(JnsStatPenagihanModel)
            .filter(JnsStatPenagihanModel.kdststagih == kdststagih)
            .first()
        )

    def create(self, jns_stat_penagihan: JnsStatPenagihan):
        db_status = JnsStatPenagihanModel(**jns_stat_penagihan.__dict__)
        self.db.add(db_status)
        self.db.commit()
        self.db.refresh(db_status)
        return db_status

    def update(self, kdststagih: str, jns_stat_penagihan: JnsStatPenagihan):
        db_status = self.get_by_id(kdststagih)
        if not db_status:
            return None

        for key, value in jns_stat_penagihan.__dict__.items():
            if key == "kdststagih":
                continue
            if value is not None:
                setattr(db_status, key, value)

        self.db.commit()
        self.db.refresh(db_status)
        return db_status

    def delete(self, kdststagih: str):
        db_status = self.get_by_id(kdststagih)
        if not db_status:
            return False
        self.db.delete(db_status)
        self.db.commit()
        return True