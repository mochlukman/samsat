from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.masterkabkota import MasterKabKota


class MasterKabKotaRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[MasterKabKota]:
        pass

    @abstractmethod
    def get_all_by_province(self, idprovinsi: int) -> List[MasterKabKota]:
        pass

    @abstractmethod
    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ) -> tuple[int, List[MasterKabKota]]:
        pass

    @abstractmethod
    def get_by_id(self, idkabkota: int) -> Optional[MasterKabKota]:
        pass

    @abstractmethod
    def create(self, master_kabkota: MasterKabKota) -> MasterKabKota:
        pass

    @abstractmethod
    def update(
        self,
        idkabkota: int,
        master_kabkota: MasterKabKota,
    ) -> Optional[MasterKabKota]:
        pass

    @abstractmethod
    def delete(self, idkabkota: int) -> bool:
        pass

    @abstractmethod
    def get_by_bpkbid(self, bpkbid: str) -> Optional[MasterKabKota]:
        pass

    @abstractmethod
    def get_by_nmkabkota(self, nmkabkota: str) -> Optional[MasterKabKota]:
        pass