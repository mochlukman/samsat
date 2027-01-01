from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.domain.entities.jnsguna import JnsGuna
from app.domain.repositories.jnsguna_repository import JnsGunaRepository
from app.infrastructure.orm.models import JnsGuna as JnsGunaModel


class JnsGunaRepositoryImpl(JnsGunaRepository):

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
                JnsGunaModel.kdguna.ilike(pattern),
                JnsGunaModel.guna.ilike(pattern),
                JnsGunaModel.gunaplat.ilike(pattern),
            )
        )

    def get_all(self, page: int = 1, limit: int = 20, search: str | None = None):
        _, items = self.get_paginated(page=page, limit=limit, search=search)
        return items

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ):
        query = self.db.query(JnsGunaModel)
        query = self._apply_search(query, search)

        total = query.order_by(None).count()
        query = query.order_by(JnsGunaModel.kdguna.asc())
        offset = (page - 1) * limit
        items = query.offset(offset).limit(limit).all()
        return total, items

    def get_by_id(self, kdguna: str):
        return self.db.query(JnsGunaModel).filter(JnsGunaModel.kdguna == kdguna).first()

    def create(self, jns_guna: JnsGuna):
        db_guna = JnsGunaModel(**jns_guna.__dict__)
        self.db.add(db_guna)
        self.db.commit()
        self.db.refresh(db_guna)
        return db_guna

    def update(self, kdguna: str, jns_guna: JnsGuna):
        db_guna = self.get_by_id(kdguna)
        if not db_guna:
            return None

        for key, value in jns_guna.__dict__.items():
            if key == "kdguna":
                continue
            if value is not None:
                setattr(db_guna, key, value)

        self.db.commit()
        self.db.refresh(db_guna)
        return db_guna

    def delete(self, kdguna: str):
        db_guna = self.get_by_id(kdguna)
        if not db_guna:
            return False
        self.db.delete(db_guna)
        self.db.commit()
        return True

    def get_by_groupbpkb(self, groupbpkb: str):
        return self.db.query(JnsGunaModel).filter(JnsGunaModel.groupbpkb == groupbpkb).first()
    
