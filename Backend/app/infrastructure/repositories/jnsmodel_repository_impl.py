from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.infrastructure.repositories.master_checks import merged
from app.core.exceptions import UnprocessableEntityError
from app.domain.entities.jnsmodel import JnsModel
from app.domain.repositories.jnsmodel_repository import JnsModelRepository
from app.infrastructure.orm.models import JnsModel as JnsModelModel


class JnsModelRepositoryImpl(JnsModelRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return self.db.query(JnsModelModel).order_by(JnsModelModel.modelid.asc()).all()

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ):
        query = self.db.query(JnsModelModel)

        if search:
            search = search.strip()
        if search:
            query = query.filter(
                or_(
                    JnsModelModel.modelid.ilike(f"%{search}%"),
                    JnsModelModel.model.ilike(f"%{search}%"),
                    JnsModelModel.katid.ilike(f"%{search}%"),
                    JnsModelModel.kdranmor.ilike(f"%{search}%"),
                )
            )

        total = query.order_by(None).count()
        query = query.order_by(JnsModelModel.modelid.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, modelid: str):
        return (
            self.db.query(JnsModelModel)
            .filter(JnsModelModel.modelid == modelid)
            .first()
        )

    def create(self, jns_model: JnsModel):
        db_model = JnsModelModel(**jns_model.__dict__)
        self.db.add(db_model)
        self.db.commit()
        self.db.refresh(db_model)
        return db_model

    def update(self, modelid: str, jns_model: JnsModel):
        db_model = self.get_by_id(modelid)
        if not db_model:
            return None

        record = merged(db_model, jns_model)
        if modelid[:1] != record.katid or (record.kdranmor or "")[:1] != record.katid:
            raise UnprocessableEntityError({"katid": "Awalan kode tidak sesuai kategori kendaraan."})

        for key, value in jns_model.__dict__.items():
            if key == "modelid":
                continue
            if value is not None:
                setattr(db_model, key, value)

        self.db.commit()
        self.db.refresh(db_model)
        return db_model

    def delete(self, modelid: str):
        db_model = self.get_by_id(modelid)
        if not db_model:
            return False
        self.db.delete(db_model)
        self.db.commit()
        return True
