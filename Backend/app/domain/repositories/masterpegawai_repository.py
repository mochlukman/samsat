from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.masterpegawai import MasterPegawai


class MasterPegawaiRepository(ABC):

    @abstractmethod
    def get_all(
        self,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ) -> List[MasterPegawai]:
        pass

    @abstractmethod
    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
        idupt: int | None = None,
        status: str | None = None,
    ):
        pass

    @abstractmethod
    def get_by_id(self, idpegawai: int) -> Optional[MasterPegawai]:
        pass

    @abstractmethod
    def create(self, master_pegawai: MasterPegawai) -> MasterPegawai:
        pass

    @abstractmethod
    def update(self, idpegawai: int, master_pegawai: MasterPegawai) -> Optional[MasterPegawai]:
        pass

    @abstractmethod
    def delete(self, idpegawai: int) -> bool:
        pass
