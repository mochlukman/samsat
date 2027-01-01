from abc import ABC, abstractmethod
from datetime import datetime
from typing import List
from app.domain.entities.sqlserver.penagihan import Penagihan, PenagihanEnhanced

class PenagihanRepository(ABC):
    @abstractmethod
    def get_by_petugas(self, petugas: str, is_not_processed: bool = False, start_date: datetime | None = None, end_date: datetime | None = None) -> List[PenagihanEnhanced]:
        pass

    @abstractmethod
    def check_status_penagihan_exists(self, status_id: str) -> bool:
        pass

    @abstractmethod
    def get_by_id(self, penagihan_id: int) -> PenagihanEnhanced | None:
        pass

    @abstractmethod
    def update(self, penagihan_id: int, user_upd: str | None, date_upd: datetime, dokumen: bytes | None, ekstensi: str | None, status_id: str | None = None, tgl_status: datetime | None = None) -> bool:
        pass

    @abstractmethod
    def get_reward_summary(self, petugas: str, start_date: datetime | None = None, end_date: datetime | None = None) -> dict:
        pass

    @abstractmethod
    def get_all_ids_by_petugas(self, petugas: str) -> List[int]:
        pass
