from datetime import datetime

from app.domain.entities.appuser import AppUser, AppUserRead
from app.domain.repositories.appuser_repository import AppUserRepository
from app.core.security import hash_password, is_password_hash
from app.core.normalization import normalize_kdgroup, normalize_kdgroup_optional


class AppUserUseCase:

    def __init__(self, repository: AppUserRepository):
        self.repository = repository

    def get_all(
        self,
        search_key: str | None = None,
        search_value: str | None = None,
        is_match: bool = False,
        userid: str | None = None,
    ) -> list[AppUserRead]:
        return self.repository.get_all(
            search_key=search_key, search_value=search_value, is_match=is_match, userid=userid,
        )

    def get_by_id(self, userid: str) -> AppUserRead | None:
        return self.repository.get_by_id(userid)

    def create(
        self,
        userid: str,
        kdtahap: str,
        kdgroup: str,
        idupt: int | None,
        pwd: str | None,
        idpeg: int | None,
        nik: str | None,
        nama: str | None,
        email: str | None,
        masaaktif: datetime | None,
        status: str | None,
        created_by: str | None,
        updated_by: str | None,
    ) -> AppUserRead:
        if pwd is not None and not is_password_hash(pwd):
            pwd = hash_password(pwd)
        kdgroup = normalize_kdgroup(kdgroup)
        app_user = AppUser(
            userid=userid,
            kdtahap=kdtahap,
            kdgroup=kdgroup,
            idupt=idupt,
            pwd=pwd,
            idpeg=idpeg,
            nik=nik,
            nama=nama,
            email=email,
            masaaktif=masaaktif,
            status=status,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(app_user)

    def update(
        self,
        userid: str,
        kdtahap: str | None,
        kdgroup: str | None,
        idupt: int | None,
        pwd: str | None,
        idpeg: int | None,
        nik: str | None,
        nama: str | None,
        email: str | None,
        masaaktif: datetime | None,
        status: str | None,
        updated_by: str | None,
    ) -> AppUserRead | None:
        if pwd is not None and not is_password_hash(pwd):
            pwd = hash_password(pwd)
        kdgroup = normalize_kdgroup_optional(kdgroup)
        app_user = AppUser(
            userid=userid,
            kdtahap=kdtahap,
            kdgroup=kdgroup,
            idupt=idupt,
            pwd=pwd,
            idpeg=idpeg,
            nik=nik,
            nama=nama,
            email=email,
            masaaktif=masaaktif,
            status=status,
            updated_by=updated_by,
        )
        return self.repository.update(userid, app_user)

    def delete(self, userid: str) -> bool:
        return self.repository.delete(userid)
