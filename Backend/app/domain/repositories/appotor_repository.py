from abc import ABC, abstractmethod
from typing import List, Optional
from app.domain.entities.appotor import AppOtor


class AppOtorRepository(ABC):

    @abstractmethod
    def get_all(
        self,
        search_key: str | None = None,
        search_value: str | None = None,
        is_match: bool = False,
    ) -> List[AppOtor]:
        pass

    @abstractmethod
    def get_by_id(self, kdgroup: str, roleid: str) -> Optional[AppOtor]:
        pass

    @abstractmethod
    def get_by_kdgroup(self, kdgroup: str) -> List[AppOtor]:
        pass

    @abstractmethod
    def create(self, app_otor: AppOtor) -> AppOtor:
        pass

    @abstractmethod
    def create_bulk(self, app_otors: List[AppOtor]) -> List[AppOtor]:
        pass

    @abstractmethod
    def update(self, kdgroup: str, roleid: str, app_otor: AppOtor) -> Optional[AppOtor]:
        pass

    @abstractmethod
    def sync_bulk(self, kdgroup: str, app_otors: List[AppOtor]) -> List[AppOtor]:
        pass

    @abstractmethod
    def delete(self, kdgroup: str, roleid: str) -> bool:
        pass
