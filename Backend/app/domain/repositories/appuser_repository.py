from datetime import timedelta
from abc import ABC, abstractmethod
from app.domain.entities.appuser import AppUser, AppUserRead


class AppUserRepository(ABC):

    @abstractmethod
    def issue_session(self, userid: str, password_hash: str, ttl: timedelta) -> str | None:
        pass

    @abstractmethod
    def get_all(
        self,
        search_key: str | None = None,
        search_value: str | None = None,
        is_match: bool = False,
        userid: str | None = None,
    ) -> list[AppUserRead]:
        pass

    @abstractmethod
    def get_by_id(self, userid: str) -> AppUserRead | None:
        pass

    @abstractmethod
    def create(self, app_user: AppUser) -> AppUserRead:
        pass

    @abstractmethod
    def update(self, userid: str, app_user: AppUser) -> AppUserRead | None:
        pass

    @abstractmethod
    def delete(self, userid: str) -> bool:
        pass
