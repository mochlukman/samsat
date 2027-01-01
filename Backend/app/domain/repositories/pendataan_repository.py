from abc import ABC, abstractmethod
from datetime import date
from decimal import Decimal
from typing import List, Optional, TypedDict
from uuid import UUID

from app.domain.entities.transpendataan import TransPendataan
from app.domain.entities.masterflow import MasterFlow
from app.domain.entities.mastertarif import ComponentTariff
from app.infrastructure.orm.models import JnsPlat, MasterWp, MasterWpData, MasterTarif
from app.schemas.pendataan_schema import (
    CalculateTaxVehicleContextDTO,
    PendataanAntreanDTO,
    PendataanFlowDTO,
    PendataanKendaraanDTO,
    PendataanHistoryDTO,
    PendataanNopolSearchDTO,
    PendataanTaxPeriodDTO,
    PaginatedResponse,
)


class PendataanComponentDetail(TypedDict):
    transid: str
    nourut: int
    usahaid: int
    detail_amount: Decimal
    tarifpjk: Decimal
    jmlomzetawal: Decimal


class PendataanComponentRecord(TypedDict):
    tarifpjk: Decimal
    jmlomzetawal: Decimal
    components: list[PendataanComponentDetail]


class PendataanRepository(ABC):

    @abstractmethod
    def get_antrean(
        self,
        current_user: str,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        pass

    @abstractmethod
    def get_pengajuan_pendataan(
        self,
        current_user: str,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        pass

    @abstractmethod
    def search_by_nopol(
        self, nopol: str, *, current_user: str, luar_wilayah: bool = False
    ) -> Optional[PendataanNopolSearchDTO]:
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
        *,
        objekbadanid: int | None = None,
    ) -> PaginatedResponse[PendataanHistoryDTO]:
        pass

    @abstractmethod
    def get_calculation_periods(self, objekbadanid: int) -> list[PendataanTaxPeriodDTO]:
        pass

    @abstractmethod
    def get_masterwp(self, idwp: int) -> Optional[MasterWp]:
        pass

    @abstractmethod
    def get_mastertarif(self, idmerk: int, namatarif: str, thnbuat: int, jnskendid: str) -> Optional[MasterTarif]:
        pass

    @abstractmethod
    def get_plate_tax_rates(self, kdplat: str) -> JnsPlat:
        pass

    @abstractmethod
    def get_masterflow(self, kdflow: str) -> Optional[MasterFlow]:
        pass

    @abstractmethod
    def get_swdkllj_tariff(self, wp: MasterWp) -> dict[str, Decimal]:
        pass

    @abstractmethod
    def get_pnbp_tariff(self, wp: MasterWp) -> dict[str, Decimal]:
        pass

    @abstractmethod
    def get_swdkllj_tariff_entries(self, wp: MasterWp) -> dict[str, ComponentTariff]:
        pass

    @abstractmethod
    def get_pnbp_tariff_entries(self, wp: MasterWp) -> dict[str, ComponentTariff]:
        pass

    @abstractmethod
    def get_nilaijual_by_jnskendid(self, jnskendid: str) -> Optional[Decimal]:
        pass

    @abstractmethod
    def get_pkb_rates(self, jnskendid: Optional[str]) -> dict[int, Decimal]:
        pass

    @abstractmethod
    def get_calculation_vehicle(
        self, idwp: int | None, objekbadanid: int | None
    ) -> tuple[MasterWp, CalculateTaxVehicleContextDTO] | None:
        pass

    @abstractmethod
    def get_calculation_progresif(
        self, wp: MasterWp, *, kdrek: str | None, rodakend: int | None
    ) -> Decimal:
        pass

    @abstractmethod
    def get_masterwpdata_with_wp(self, idwp: int) -> tuple[Optional[MasterWpData], Optional[MasterWp]]:
        pass

    @abstractmethod
    def has_saved_tax_period(self, idwpdata: int, awal: date, akhir: date) -> bool:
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
        masa_pajak_details: list,
        component_records: list[PendataanComponentRecord],
        status: str,
        created_by: str,
    ) -> list[tuple[int, str]]:
        pass
