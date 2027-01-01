from abc import ABC, abstractmethod
from typing import Optional

from app.infrastructure.orm.models import MasterTarif, MasterWp
from app.schemas.penetapan_schema import (
    PaginatedResponse,
    PenetapanPendingDTO,
    PenetapanDetailDTO,
    ProcessPenetapanRequest
)

class PenetapanRepository(ABC):

    @abstractmethod
    def get_pending_penetapan(self, nopol: Optional[str] = None, is_match: bool = False, page: int = 1, limit: int = 10) -> PaginatedResponse[PenetapanPendingDTO]:
        pass

    @abstractmethod
    def get_penetapan_detail(self, idpendataan: int) -> Optional[PenetapanDetailDTO]:
        pass

    @abstractmethod
    def save_penetapan(
        self,
        request: ProcessPenetapanRequest,
        current_user: str,
        skp: str
    ) -> tuple[int, int, str]:
        pass

    @abstractmethod
    def get_latest_skp_for_year(self, year_prefix: str) -> Optional[str]:
        pass

    @abstractmethod
    def get_mastertarif(self, idmerk: int, tipe: str, thnbuat: int) -> Optional[MasterTarif]:
        pass

    @abstractmethod
    def get_master_wp_by_idpwdata(self, idwpdata: int) -> Optional[MasterWp]:
        pass
