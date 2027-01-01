from sqlalchemy import String, cast, or_
from sqlalchemy.orm import Session
from app.domain.entities.appotor import AppOtor
from app.domain.repositories.appotor_repository import AppOtorRepository
from app.infrastructure.orm.models import AppOtor as AppOtorModel


class AppOtorRepositoryImpl(AppOtorRepository):

    def __init__(self, db: Session):
        self.db = db

    def _apply_search(self, query, search_key: str | None, search_value: str | None, is_match: bool):
        if not search_value:
            return query
        value = search_value.strip()
        if not value:
            return query

        columns = {
            "kdgroup": AppOtorModel.kdgroup,
            "roleid": AppOtorModel.roleid,
            "ket": AppOtorModel.ket,
            "created_by": AppOtorModel.created_by,
            "updated_by": AppOtorModel.updated_by,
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
        query = self.db.query(AppOtorModel)
        query = self._apply_search(query, search_key, search_value, is_match)
        return query.order_by(AppOtorModel.kdgroup.asc(), AppOtorModel.roleid.asc()).all()

    def get_by_id(self, kdgroup: str, roleid: str):
        return (
            self.db.query(AppOtorModel)
            .filter(AppOtorModel.kdgroup == kdgroup, AppOtorModel.roleid == roleid)
            .first()
        )

    def get_by_kdgroup(self, kdgroup: str):
        return (
            self.db.query(AppOtorModel)
            .filter(AppOtorModel.kdgroup == kdgroup)
            .order_by(AppOtorModel.kdgroup.asc(), AppOtorModel.roleid.asc())
            .all()
        )

    def create(self, app_otor: AppOtor):
        db_otor = AppOtorModel(**app_otor.__dict__)
        self.db.add(db_otor)
        self.db.commit()
        self.db.refresh(db_otor)
        return db_otor

    def create_bulk(self, app_otors: list[AppOtor]):
        db_otors = [AppOtorModel(**app_otor.__dict__) for app_otor in app_otors]
        self.db.add_all(db_otors)
        self.db.commit()
        for db_otor in db_otors:
            self.db.refresh(db_otor)
        return db_otors

    def update(self, kdgroup: str, roleid: str, app_otor: AppOtor):
        db_otor = self.get_by_id(kdgroup, roleid)
        if not db_otor:
            return None

        for key, value in app_otor.__dict__.items():
            if key in {"kdgroup", "roleid"}:
                continue
            if value is not None:
                setattr(db_otor, key, value)

        self.db.commit()
        self.db.refresh(db_otor)
        return db_otor

    def sync_bulk(self, kdgroup: str, app_otors: list[AppOtor]):
        existing = (
            self.db.query(AppOtorModel)
            .filter(AppOtorModel.kdgroup == kdgroup)
            .all()
        )
        existing_by_roleid: dict[str, AppOtorModel] = {
            record.roleid: record for record in existing
        }

        payload_roleids = {app_otor.roleid for app_otor in app_otors}
        existing_roleids = set(existing_by_roleid.keys())

        for app_otor in app_otors:
            db_otor = existing_by_roleid.get(app_otor.roleid)
            if db_otor:
                for field, value in app_otor.__dict__.items():
                    if field in {"kdgroup", "roleid"}:
                        continue
                    if value is not None:
                        setattr(db_otor, field, value)
            else:
                db_otor = AppOtorModel(**app_otor.__dict__)
                self.db.add(db_otor)

        to_delete = existing_roleids - payload_roleids
        if to_delete:
            (
                self.db.query(AppOtorModel)
                .filter(
                    AppOtorModel.kdgroup == kdgroup,
                    AppOtorModel.roleid.in_(to_delete),
                )
                .delete(synchronize_session=False)
            )

        self.db.commit()
        return (
            self.db.query(AppOtorModel)
            .filter(AppOtorModel.kdgroup == kdgroup)
            .order_by(AppOtorModel.kdgroup.asc(), AppOtorModel.roleid.asc())
            .all()
        )

    def delete(self, kdgroup: str, roleid: str):
        db_otor = self.get_by_id(kdgroup, roleid)
        if not db_otor:
            return False
        self.db.delete(db_otor)
        self.db.commit()
        return True
