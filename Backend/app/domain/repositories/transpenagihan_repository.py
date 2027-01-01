from datetime import date
from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.transpenagihan import TransPenagihan
from app.schemas.surat_tagihan_schema import (
    EligibleTaxpayersDTO,
    PaginatedResponse,
    SuratTagihanCreateRequest,
    SuratTagihanCreateResponse,
    SuratTagihanDetailResponse,
    SuratTagihanListItemDTO,
    SuratTagihanUpdateRequest,
    TaxPayerDetailDTO,
    TaxPayerVehicleDetailDTO,
)


class TransPenagihanRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[TransPenagihan]:
        pass

    @abstractmethod
    def get_eligible_taxpayers(
        self,
        search_key: Optional[str] = None,
        search_value: Optional[str] = None,
        roda: Optional[str] = None,
        page: int = 1,
        limit: int = 10,
        current_user: str = "sysadmin",
    ) -> PaginatedResponse[EligibleTaxpayersDTO]:
        pass

    @abstractmethod
    def get_taxpayer_detail(
        self,
        idwp: int,
        current_user: str = "sysadmin",
    ) -> Optional[TaxPayerVehicleDetailDTO]:
        pass

    @abstractmethod
    def has_surat_tagihan(self, idwp: int) -> bool:
        pass

    @abstractmethod
    def get_surat_tagihan_list(
        self,
        search_key: Optional[str] = None,
        search_value: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        roda: Optional[str] = None,
        page: int = 1,
        limit: int = 10,
        current_user: str = "sysadmin",
        status_filter: Optional[str] = None,
    ) -> PaginatedResponse[SuratTagihanListItemDTO]:
        pass

    @abstractmethod
    def get_surat_tagihan_detail(
        self,
        id_penagihan: int,
        current_user: str = "sysadmin",
    ) -> Optional[SuratTagihanDetailResponse]:
        pass

    @abstractmethod
    def get_surat_tagihan_cetak(
        self,
        id_penagihan: int,
        current_user: str,
    ) -> SuratTagihanCreateResponse:
        pass

    @abstractmethod
    def get_surat_tagihan_statuses(self) -> list[dict[str, Optional[str]]]:
        pass

    @abstractmethod
    def create_surat_tagihan(
        self,
        request: SuratTagihanCreateRequest,
        current_user: str,
    ) -> SuratTagihanCreateResponse:
        pass

    @abstractmethod
    def update_surat_tagihan(
        self,
        id_penagihan: int,
        request: SuratTagihanUpdateRequest,
        current_user: str,
    ) -> None:
        pass

    @abstractmethod
    def get_by_id(self, idpenagihan: int) -> Optional[TransPenagihan]:
        pass

    @abstractmethod
    def create(self, trans_penagihan: TransPenagihan) -> TransPenagihan:
        pass

    @abstractmethod
    def update(
        self, idpenagihan: int, trans_penagihan: TransPenagihan
    ) -> Optional[TransPenagihan]:
        pass

    @abstractmethod
    def delete(self, idpenagihan: int) -> bool:
        pass

    @abstractmethod
    def get_laporan_rekap(tglsurat_start: date, tglsurat_end: date, idwilayah: int | None, is_paid: bool
    ) -> Optional[TransPenagihan]:
        pass

    @abstractmethod
    def get_laporan_rincian(tglsurat_start: date, tglsurat_end: date, idwilayah: int | None, is_paid: bool
    ) -> Optional[TransPenagihan]:
        pass

    @abstractmethod
    def get_laporan_reward(tglsurat_start: date, tglsurat_end: date, idwilayah: int | None, is_paid: bool
    ) -> Optional[TransPenagihan]:
        pass
