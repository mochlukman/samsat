from abc import ABC, abstractmethod
from decimal import Decimal
from typing import List, Optional, Any

from app.domain.entities.transpendataan import TransPendataan
from app.infrastructure.orm.models import MasterWp, MasterWpData, MasterTarif
from app.schemas.pendataan_schema import (
    PendataanAntreanDTO,
    PendataanFlowDTO,
    PendataanKendaraanDTO,
    PendataanHistoryDTO,
    PaginatedResponse,
)


class PendataanRepository(ABC):

    @abstractmethod
    def get_antrean(
        self, 
        current_user: str,
        nopol: Optional[str] = None, 
        is_match: bool = False, 
        luar_wilayah: bool = False,
        page: int = 1, 
        limit: int = 10
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        pass

    @abstractmethod
    def get_kendaraan(self, idwp: int) -> List[PendataanKendaraanDTO]:
        pass

    @abstractmethod
    def get_history(
        self,
        id_wp: int,
        page: int = 1,
        limit: int = 10,
        sort: str = "uruttgl",
        order: str = "desc",
    ) -> PaginatedResponse[PendataanHistoryDTO]:
        pass

    @abstractmethod
    def get_masterwp(self, idwp: int) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def get_mastertarif(self, idmerk: int, tipe: str, thnbuat: int) -> Optional[MasterTarif]:
        pass

    @abstractmethod
    def get_nilaijual_by_jnskendid(self, jnskendid: str) -> Optional[Decimal]:
        pass

    @abstractmethod
    def get_masterwp_with_details(self, idwp: int) -> tuple[Optional[MasterWp], Optional[Any], Optional[Any], Optional[Any]]:
        pass

    @abstractmethod
    def get_masterwpdata_with_wp(self, idwp: int) -> tuple[Optional[MasterWpData], Optional[MasterWp]]:
        pass
        
    @abstractmethod
    def create_masterwpdata(self, idwp: int, created_by: str) -> MasterWpData:
        pass
        
    @abstractmethod
    def get_flow(self) -> List[PendataanFlowDTO]:
        pass
        
    @abstractmethod
    def save_pendataan(
        self,
        idwpdata: int,
        kdflow: str,
        spt: str,
        masa_pajak_details: list,
        status: str,
        created_by: str,
        jmlomzetawal: float,
    ) -> int:
        pass
