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
    def search_mutasi_keluar(self, nopol: str, idkabkota: int) -> List[MasterWp]:
        pass

    @abstractmethod
    def lock_mutasi_keluar(self, idwp: int) -> MasterWp | None:
        pass

    @abstractmethod
    def save_mutasi_keluar_upt(self, idwp: int, userid: str, cancel: bool) -> MasterWp:
        pass

    @abstractmethod
    def mutasi_destinations(self, origin: int) -> list[dict]:
        pass

    @abstractmethod
    def local_mutasi_code(self, origin: int, idkabkota: int, idkecamatan: int, idkelurahan: int) -> str | None:
        pass

    @abstractmethod
    def external_mutasi_allowed(self, origin: int, idkabkotaall: int) -> bool:
        pass

    @abstractmethod
    def save_police_mutasi(self, wp: MasterWp, changes: dict, history_code: str, userid: str) -> MasterWp:
        pass

    @abstractmethod
    def mutasi_keluar_accounts(self, idwp: int) -> list[tuple[int, bool]]:
        """Return PKB object IDs and whether each has unpaid assessments."""
        pass

    @abstractmethod
    def mutasi_keluar_details(self, wp: MasterWp, idwpdata: int) -> dict:
        pass

    @abstractmethod
    def get_all(
        self,
        filters: dict | None = None,
        page: int | None = None,
        limit: int | None = None,
        ordering: str = "-idwp",
    ) -> List[MasterWp]:
        pass

    @abstractmethod
    def get_by_id(self, idwp: int) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def get_by_objekbadanno(self, objekbadanno: str) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def deactivate_by_objekbadanno_after_registration_transfer(
        self,
        idwp,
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
    def create(self, master_wp: MasterWp, *, userupdhist: str, kdhist: str | None = "new") -> MasterWp:
        pass

    @abstractmethod
    def update(
        self,
        idwp: int,
        master_wp: MasterWp,
        fields_set: set[str] | None = None,
        change_prefix: str | None = None,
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
        idkabkokta: int | None = None,
        idkecamatan: int | None = None,
        idkelurahan: int | None = None,
    ) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def clear_mutasi_masuk_validation(self, idwp: int) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def restore_mutasi_masuk_from_history(
        self, idwp: int, objekbadanno: str, updated_by: str
    ) -> Optional[MasterWp]:
        pass
