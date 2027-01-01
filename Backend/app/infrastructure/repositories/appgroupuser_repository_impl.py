from sqlalchemy import String, cast, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.domain.entities.appgroupuser import AppGroupUser
from app.domain.repositories.appgroupuser_repository import AppGroupUserRepository
from app.infrastructure.orm.models import AppGroupUser as AppGroupUserModel


class AppGroupUserRepositoryImpl(AppGroupUserRepository):

    def __init__(self, db: Session):
        self.db = db

    def _apply_search(self, query, search_key: str | None, search_value: str | None, is_match: bool):
        if not search_value:
            return query
        value = search_value.strip()
        if not value:
            return query

        columns = {
            "kdgroup": AppGroupUserModel.kdgroup,
            "nmgroup": AppGroupUserModel.nmgroup,
            "ket": AppGroupUserModel.ket,
            "stinsert": AppGroupUserModel.stinsert,
            "stupdate": AppGroupUserModel.stupdate,
            "stdelete": AppGroupUserModel.stdelete,
            "stview": AppGroupUserModel.stview,
            "created_by": AppGroupUserModel.created_by,
            "updated_by": AppGroupUserModel.updated_by,
        }

        key = (search_key or "").strip()
        if key and key in columns:
            target_columns = [columns[key]]
        else:
            target_columns = list(columns.values())

        if is_match:
            predicates = [cast(col, String) == value for col in target_columns]
        else:
            like_value = f"%{value}%"
            predicates = [cast(col, String).ilike(like_value) for col in target_columns]
        return query.filter(or_(*predicates))

    def get_all(self, search_key: str | None = None, search_value: str | None = None, is_match: bool = False):
        query = self.db.query(AppGroupUserModel)
        query = self._apply_search(query, search_key, search_value, is_match)
        return query.order_by(AppGroupUserModel.kdgroup.asc()).all()

    def get_by_id(self, kdgroup: str):
        return self.db.query(AppGroupUserModel).filter(AppGroupUserModel.kdgroup == kdgroup).first()

    def create(self, group_user: AppGroupUser):
        db_group_user = AppGroupUserModel(**group_user.__dict__)
        self.db.add(db_group_user)
        self.db.commit()
        self.db.refresh(db_group_user)
        return db_group_user

    def update(self, kdgroup: str, group_user: AppGroupUser):
        db_group_user = self.get_by_id(kdgroup)
        if not db_group_user:
            return None

        for key, value in group_user.__dict__.items():
            if key == "kdgroup":
                continue
            if value is not None:
                setattr(db_group_user, key, value)

        self.db.commit()
        self.db.refresh(db_group_user)
        return db_group_user

    def delete(self, kdgroup: str):
        db_group_user = self.get_by_id(kdgroup)
        if not db_group_user:
            return False
        try:
            self.db.delete(db_group_user)
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise
        return True
