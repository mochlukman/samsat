from sqlalchemy import String, cast, delete, or_
from app.core.session_store import APPUSER_SESSIONS, LoginSession
from sqlalchemy.orm import Session
from datetime import timedelta
from app.domain.entities.appuser import AppUser, AppUserRead
from app.domain.repositories.appuser_repository import AppUserRepository
from app.infrastructure.orm.models import AppUser as AppUserModel
from app.infrastructure.orm.models import AppGroupUser as AppGroupUserModel
from app.infrastructure.orm.models import MasterKabKota as MasterKabKotaModel
from app.infrastructure.orm.models import MasterPegawai as MasterPegawaiModel
from app.infrastructure.orm.models import MasterUpt as MasterUptModel


class AppUserRepositoryImpl(AppUserRepository):

    def __init__(self, db: Session):
        self.db = db

    def _apply_search(self, query, search_key: str | None, search_value: str | None, is_match: bool):
        if not search_value:
            return query
        value = search_value.strip()
        if not value:
            return query

        columns = {
            "userid": AppUserModel.userid,
            "idupt": AppUserModel.idupt,
            "kdtahap": AppUserModel.kdtahap,
            "idpeg": AppUserModel.idpeg,
            "kdgroup": AppGroupUserModel.nmgroup,
            "nik": AppUserModel.nik,
            "nama": AppUserModel.nama,
            "email": AppUserModel.email,
            "masaaktif": AppUserModel.masaaktif,
            "status": AppUserModel.status,
            "created_by": AppUserModel.created_by,
            "updated_by": AppUserModel.updated_by,
            "pegawai_nama": MasterPegawaiModel.nama,
            "nmkabkota": MasterKabKotaModel.nmkabkota,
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

    def get_all(
        self,
        search_key: str | None = None,
        search_value: str | None = None,
        is_match: bool = False,
        userid: str | None = None,
    ) -> list[AppUserRead]:
        query = (
            self.db.query(AppUserModel)
            .outerjoin(MasterPegawaiModel, AppUserModel.idpeg == MasterPegawaiModel.idpegawai)
            .outerjoin(AppGroupUserModel, AppUserModel.kdgroup == AppGroupUserModel.kdgroup)
            .outerjoin(MasterUptModel, AppUserModel.idupt == MasterUptModel.idupt)
            .outerjoin(MasterKabKotaModel, MasterUptModel.idkabkota == MasterKabKotaModel.idkabkota)
        )
        if userid is not None:
            query = query.filter(AppUserModel.userid == userid)
        query = self._apply_search(query, search_key, search_value, is_match)
        rows = (
            query.add_columns(
                MasterPegawaiModel.nama.label("pegawai_nama"),
                MasterKabKotaModel.nmkabkota.label("nmkabkota"),
            )
            .order_by(AppUserModel.userid.asc())
            .all()
        )

        users: list[AppUserModel] = []
        for user, pegawai_nama, nmkabkota in rows:
            setattr(user, "pegawai_nama", pegawai_nama)
            setattr(user, "nmkabkota", nmkabkota)
            users.append(user)
        return users

    def get_by_id(self, userid: str) -> AppUserRead | None:
        row = (
            self.db.query(AppUserModel)
            .outerjoin(MasterPegawaiModel, AppUserModel.idpeg == MasterPegawaiModel.idpegawai)
            .outerjoin(MasterUptModel, AppUserModel.idupt == MasterUptModel.idupt)
            .outerjoin(MasterKabKotaModel, MasterUptModel.idkabkota == MasterKabKotaModel.idkabkota)
            .add_columns(
                MasterPegawaiModel.nama.label("pegawai_nama"),
                MasterKabKotaModel.nmkabkota.label("nmkabkota"),
                MasterKabKotaModel.idkabkota.label("idkabkota"),
            )
            .filter(AppUserModel.userid == userid)
            .first()
        )
        if not row:
            return None
        user, pegawai_nama, nmkabkota, idkabkota = row
        setattr(user, "pegawai_nama", pegawai_nama)
        setattr(user, "nmkabkota", nmkabkota)
        setattr(user, "idkabkota", idkabkota)
        return user

    def issue_session(self, userid: str, password_hash: str, ttl: timedelta) -> str | None:
        # Serialize session issuance with concurrent credential changes.
        user = self.db.query(AppUserModel.userid).filter(
            AppUserModel.userid == userid, AppUserModel.pwd == password_hash,
        ).with_for_update().first()
        if not user:
            return None
        token = APPUSER_SESSIONS.issue(self.db, userid, ttl)
        self.db.commit()
        return token

    def create(self, app_user: AppUser) -> AppUserRead:
        db_user = AppUserModel(**app_user.__dict__)
        self.db.add(db_user)
        self.db.commit()
        self.db.refresh(db_user)
        return self.get_by_id(db_user.userid) or db_user

    def update(self, userid: str, app_user: AppUser) -> AppUserRead | None:
        db_user = self.get_by_id(userid)
        if not db_user:
            return None

        for key, value in app_user.__dict__.items():
            if key == "userid":
                continue
            if value is not None:
                setattr(db_user, key, value)

        self.db.flush()
        self.db.execute(delete(LoginSession).where(LoginSession.userid == userid))
        self.db.commit()
        self.db.refresh(db_user)
        return self.get_by_id(userid) or db_user

    def delete(self, userid: str) -> bool:
        db_user = self.get_by_id(userid)
        if not db_user:
            return False
        self.db.delete(db_user)
        self.db.flush()
        self.db.execute(delete(LoginSession).where(LoginSession.userid == userid))
        self.db.commit()
        return True
