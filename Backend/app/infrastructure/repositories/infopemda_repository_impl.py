from sqlalchemy.orm import Session

from app.domain.entities.infopemda import InfoPemda
from app.domain.repositories.infopemda_repository import InfoPemdaRepository
from app.infrastructure.orm.models import InfoPemda as InfoPemdaModel


class InfoPemdaRepositoryImpl(InfoPemdaRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return self.db.query(InfoPemdaModel).order_by(InfoPemdaModel.pemdaid.asc()).all()

    def get_by_id(self, pemdaid: str):
        return (
            self.db.query(InfoPemdaModel)
            .filter(InfoPemdaModel.pemdaid == pemdaid)
            .first()
        )

    def create(self, info_pemda: InfoPemda):
        db_info_pemda = InfoPemdaModel(**info_pemda.__dict__)
        self.db.add(db_info_pemda)
        self.db.commit()
        self.db.refresh(db_info_pemda)
        return db_info_pemda

    def update(self, pemdaid: str, info_pemda: InfoPemda):
        db_info_pemda = self.get_by_id(pemdaid)
        if not db_info_pemda:
            return None

        for key, value in info_pemda.__dict__.items():
            if key == "pemdaid":
                continue
            if value is not None:
                setattr(db_info_pemda, key, value)

        self.db.commit()
        self.db.refresh(db_info_pemda)
        return db_info_pemda

    def delete(self, pemdaid: str):
        db_info_pemda = self.get_by_id(pemdaid)
        if not db_info_pemda:
            return False
        self.db.delete(db_info_pemda)
        self.db.commit()
        return True
