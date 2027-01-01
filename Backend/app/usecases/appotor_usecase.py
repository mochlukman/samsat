from typing import List
from app.domain.entities.appotor import AppOtor
from app.domain.repositories.appotor_repository import AppOtorRepository
from app.core.normalization import normalize_kdgroup


class AppOtorUseCase:

    def __init__(self, repository: AppOtorRepository):
        self.repository = repository

    def get_all(
        self,
        search_key: str | None = None,
        search_value: str | None = None,
        is_match: bool = False,
    ) -> List[AppOtor]:
        return self.repository.get_all(search_key=search_key, search_value=search_value, is_match=is_match)

    def get_by_id(self, kdgroup: str, roleid: str) -> AppOtor | None:
        kdgroup = normalize_kdgroup(kdgroup)
        return self.repository.get_by_id(kdgroup, roleid)

    def get_by_kdgroup(self, kdgroup: str) -> list[AppOtor]:
        kdgroup = normalize_kdgroup(kdgroup)
        return self.repository.get_by_kdgroup(kdgroup)

    def create(
        self,
        kdgroup: str,
        roleid: str,
        ket: str | None,
        created_by: str | None,
        updated_by: str | None,
    ) -> AppOtor:
        kdgroup = normalize_kdgroup(kdgroup)
        app_otor = AppOtor(
            kdgroup=kdgroup,
            roleid=roleid,
            ket=ket,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(app_otor)

    def create_bulk(self, payloads: list[dict]) -> list[AppOtor]:
        app_otors = [
            AppOtor(
                kdgroup=normalize_kdgroup(payload["kdgroup"]),
                roleid=payload["roleid"],
                ket=payload.get("ket"),
                created_by=payload.get("created_by"),
                updated_by=payload.get("updated_by"),
            )
            for payload in payloads
        ]
        return self.repository.create_bulk(app_otors)

    def update(
        self,
        kdgroup: str,
        roleid: str,
        ket: str | None,
        updated_by: str | None,
    ) -> AppOtor | None:
        kdgroup = normalize_kdgroup(kdgroup)
        app_otor = AppOtor(
            kdgroup=kdgroup,
            roleid=roleid,
            ket=ket,
            updated_by=updated_by,
        )
        return self.repository.update(kdgroup, roleid, app_otor)

    def sync_bulk(self, kdgroup: str, payloads: list[dict]) -> list[AppOtor]:
        kdgroup = normalize_kdgroup(kdgroup)
        app_otors = [
            AppOtor(
                kdgroup=kdgroup,
                roleid=payload["roleid"],
                ket=payload.get("ket"),
                updated_by=payload.get("updated_by"),
            )
            for payload in payloads
        ]
        return self.repository.sync_bulk(kdgroup, app_otors)

    def delete(self, kdgroup: str, roleid: str) -> bool:
        kdgroup = normalize_kdgroup(kdgroup)
        return self.repository.delete(kdgroup, roleid)
