from abc import ABC, abstractmethod
from datetime import date
from typing import List, Optional

from app.domain.entities.masterwp import MasterWp


class MasterWpRepository(ABC):

    @abstractmethod
    def count_total(self, idprovinsi: int | None = None) -> int:
        pass

    @abstractmethod
    def count_by_kabkota(self, idprovinsi: int | None = None) -> list[tuple[int, int]]:
        pass

    @abstractmethod
    def count_with_filters(self, filters: dict | None = None) -> int:
        pass

    @abstractmethod
    def get_all(
        self,
        filters: dict | None = None,
        page: int | None = None,
        limit: int | None = None,
    ) -> List[MasterWp]:
        pass

    @abstractmethod
    def get_by_id(self, idwp: int) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def get_by_objekbadanno(self, objekbadanno: str) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def deactivate_by_objekbadanno(
        self,
        objekbadanno: str,
        updated_by: str | None = None,
    ) -> int:
        pass

    @abstractmethod
    def activate_by_objekbadanno_with_inactive_status(
        self,
        objekbadanno: str,
        updated_by: str | None = None,
    ) -> int:
        pass

    @abstractmethod
    def has_inactive_by_objekbadanno(self, objekbadanno: str) -> bool:
        pass

    @abstractmethod
    def create(self, master_wp: MasterWp) -> MasterWp:
        pass

    @abstractmethod
    def update(
        self,
        idwp: int,
        master_wp: MasterWp,
        fields_set: set[str] | None = None,
    ) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def delete(self, idwp: int) -> bool:
        pass

    @abstractmethod
    def update_validation_dates(
        self,
        idwp: int,
        tglvaliduptout: date | None = None,
        tglvalidpolout: date | None = None,
        validoutbyupt: str | None = None,
        validoutbypol: str | None = None,
        tglvaliduptin: date | None = None,
        tglvalidpolin: date | None = None,
        validinbyupt: str | None = None,
        validinbypol: str | None = None,
    ) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def clear_mutasi_masuk_validation(self, idwp: int) -> Optional[MasterWp]:
        pass
