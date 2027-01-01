from abc import ABC, abstractmethod
from typing import Any, List, Optional

from app.domain.entities.masterbendahara import MasterBendahara


class MasterBendaharaRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[MasterBendahara]:
        pass

    @abstractmethod
    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 200,
        search_key: str | None = None,
        search_value: str | None = None,
    ) -> tuple[int, List[MasterBendahara]]:
        pass

    @abstractmethod
    def get_by_id(self, idbend: int) -> Optional[MasterBendahara]:
        pass

    @abstractmethod
    def get_with_pegawai_by_idupt(self, idupt: int) -> List[dict[str, Any]]:
        pass

    @abstractmethod
    def create(self, master_bendahara: MasterBendahara) -> MasterBendahara:
        pass

    @abstractmethod
    def update(
        self, idbend: int, master_bendahara: MasterBendahara, *, clear_coordinator: bool = False
    ) -> Optional[MasterBendahara]:
        pass

    @abstractmethod
    def delete(self, idbend: int) -> bool:
        pass
