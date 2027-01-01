from abc import ABC, abstractmethod
from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple

from app.domain.entities.masterflow import MasterFlow
from app.domain.entities.masterwp import MasterWp


class HitungTarifRepository(ABC):

    @abstractmethod
    def get_kendaraan_list(
        self,
        search_key: Optional[str] = None,
        search_value: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
    ) -> Tuple[List[Dict[str, Any]], int]:
        pass

    @abstractmethod
    def get_flow_list(self) -> List[MasterFlow]:
        pass

    @abstractmethod
    def get_flow_by_kdflow(self, kdflow: str) -> Optional[MasterFlow]:
        pass

    @abstractmethod
    def get_wp_detail_for_hitung(self, idwp: int) -> Optional[Dict[str, Any]]:
        pass
    @abstractmethod
    def get_mastertarif(self, tipe: Optional[str], thnbuat: Optional[int], jnskendid: Optional[str]) -> Optional[Any]:
        pass

    @abstractmethod
    def get_swdkllj_tariff(self, wp: Optional[MasterWp]) -> dict[str, str | Decimal]:
        pass

    @abstractmethod
    def get_pkb_rates(self, jnskendid: Optional[str]) -> dict[int, Decimal]:
        pass

    @abstractmethod
    def get_jnsjr(self, jnsjrid: Optional[str]) -> Optional[Any]:
        pass

    @abstractmethod
    def get_pnbp_tariff(self, wp: Optional[MasterWp]) -> dict[str, str | Decimal]:
        pass
