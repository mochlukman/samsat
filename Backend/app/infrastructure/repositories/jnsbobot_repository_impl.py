from sqlalchemy.orm import Session

from app.domain.entities.jnsbobot import JnsBobot
from app.domain.repositories.jnsbobot_repository import JnsBobotRepository
from app.infrastructure.orm.models import JnsBobot as JnsBobotModel


class JnsBobotRepositoryImpl(JnsBobotRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return self.db.query(JnsBobotModel).order_by(JnsBobotModel.bobotid.asc()).all()

    def get_by_id(self, bobotid: int):
        return self.db.query(JnsBobotModel).filter(JnsBobotModel.bobotid == bobotid).first()

    def create(self, jns_bobot: JnsBobot):
        db_jns_bobot = JnsBobotModel(**jns_bobot.__dict__)
        self.db.add(db_jns_bobot)
        self.db.commit()
        self.db.refresh(db_jns_bobot)
        return db_jns_bobot

    def update(self, bobotid: int, jns_bobot: JnsBobot):
        db_jns_bobot = self.get_by_id(bobotid)
        if not db_jns_bobot:
            return None

        for key, value in jns_bobot.__dict__.items():
            if key == "bobotid":
                continue
            if value is not None:
                setattr(db_jns_bobot, key, value)

        self.db.commit()
        self.db.refresh(db_jns_bobot)
        return db_jns_bobot

    def delete(self, bobotid: int):
        db_jns_bobot = self.get_by_id(bobotid)
        if not db_jns_bobot:
            return False
        self.db.delete(db_jns_bobot)
        self.db.commit()
        return True
