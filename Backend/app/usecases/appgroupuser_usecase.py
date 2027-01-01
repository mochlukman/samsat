from typing import List
from app.domain.entities.appgroupuser import AppGroupUser
from app.domain.repositories.appgroupuser_repository import AppGroupUserRepository
from app.core.normalization import normalize_kdgroup


class AppGroupUserUseCase:

    def __init__(self, repository: AppGroupUserRepository):
        self.repository = repository

    def get_all(
        self,
        search_key: str | None = None,
        search_value: str | None = None,
        is_match: bool = False,
    ) -> List[AppGroupUser]:
        return self.repository.get_all(search_key=search_key, search_value=search_value, is_match=is_match)

    def get_by_id(self, kdgroup: str) -> AppGroupUser | None:
        kdgroup = normalize_kdgroup(kdgroup)
        return self.repository.get_by_id(kdgroup)

    def create(
        self,
        kdgroup: str,
        nmgroup: str,
        ket: str | None,
        stinsert: str | None,
        stupdate: str | None,
        stdelete: str | None,
        stview: str | None,
        created_by: str | None,
        updated_by: str | None,
    ) -> AppGroupUser:
        kdgroup = normalize_kdgroup(kdgroup)
        group_user = AppGroupUser(
            kdgroup=kdgroup,
            nmgroup=nmgroup,
            ket=ket,
            stinsert=stinsert,
            stupdate=stupdate,
            stdelete=stdelete,
            stview=stview,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(group_user)

    def update(
        self,
        kdgroup: str,
        nmgroup: str | None,
        ket: str | None,
        stinsert: str | None,
        stupdate: str | None,
        stdelete: str | None,
        stview: str | None,
        updated_by: str | None,
    ) -> AppGroupUser | None:
        kdgroup = normalize_kdgroup(kdgroup)
        group_user = AppGroupUser(
            kdgroup=kdgroup,
            nmgroup=nmgroup,
            ket=ket,
            stinsert=stinsert,
            stupdate=stupdate,
            stdelete=stdelete,
            stview=stview,
            updated_by=updated_by,
        )
        return self.repository.update(kdgroup, group_user)

    def delete(self, kdgroup: str) -> bool:
        kdgroup = normalize_kdgroup(kdgroup)
        return self.repository.delete(kdgroup)
