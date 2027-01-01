from sqlalchemy import String, cast, or_
from sqlalchemy.orm import Session
from app.domain.entities.approle import AppRole
from app.domain.repositories.approle_repository import AppRoleRepository
from app.infrastructure.orm.models import AppRole as AppRoleModel


class AppRoleRepositoryImpl(AppRoleRepository):

    def __init__(self, db: Session):
        self.db = db

    def _apply_search(self, query, search_key: str | None, search_value: str | None, is_match: bool):
        if not search_value:
            return query
        value = search_value.strip()
        if not value:
            return query

        columns = {
            "roleid": AppRoleModel.roleid,
            "idapp": AppRoleModel.idapp,
            "role": AppRoleModel.role,
            "role_type": AppRoleModel.role_type,
            "menuid": AppRoleModel.menuid,
            "parentid": AppRoleModel.parentid,
            "bantuan": AppRoleModel.bantuan,
            "link": AppRoleModel.link,
            "icon": AppRoleModel.icon,
            "kdlevel": AppRoleModel.kdlevel,
            "is_show": AppRoleModel.is_show,
            "created_by": AppRoleModel.created_by,
            "updated_by": AppRoleModel.updated_by,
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
        query = self.db.query(AppRoleModel)
        query = self._apply_search(query, search_key, search_value, is_match)
        return query.order_by(AppRoleModel.roleid.asc()).all()

    def get_by_id(self, roleid: str):
        return self.db.query(AppRoleModel).filter(AppRoleModel.roleid == roleid).first()

    def create(self, app_role: AppRole):
        db_role = AppRoleModel(**app_role.__dict__)
        self.db.add(db_role)
        self.db.commit()
        self.db.refresh(db_role)
        return db_role

    def update(self, roleid: str, app_role: AppRole):
        db_role = self.get_by_id(roleid)
        if not db_role:
            return None

        for key, value in app_role.__dict__.items():
            if key == "roleid":
                continue
            if value is not None:
                setattr(db_role, key, value)

        self.db.commit()
        self.db.refresh(db_role)
        return db_role

    def delete(self, roleid: str):
        db_role = self.get_by_id(roleid)
        if not db_role:
            return False
        self.db.delete(db_role)
        self.db.commit()
        return True
