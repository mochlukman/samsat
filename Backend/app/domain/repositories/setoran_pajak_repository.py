from abc import ABC, abstractmethod
from typing import List, Optional

from app.schemas.setoran_pajak_schema import (
    AvailablePaymentDTO,
    BendaharaDTO,
    CetakDTO,
    PaginatedResponse,
    PegawaiDTO,
    SaveDetailRequest,
    SaveDetailResponse,
    SetoranPajakCreateRequest,
    SetoranPajakCreateResponse,
    SetoranPajakDetailDTO,
    SetoranPajakListItemDTO,
    SetoranPajakUpdateRequest,
    SetoranPajakUpdateResponse,
    UpdateDetailRequest,
)


class SetoranPajakRepository(ABC):

    @abstractmethod
    def get_list(
        self,
        tahun: Optional[int] = None,
        idupt: int | tuple[int, ...] | None = None,
        nosts: Optional[str] = None,
        penyetor: Optional[str] = None,
        tglsts: Optional[str] = None,
        kdrek: Optional[str] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
        sort_by: Optional[str] = None,
        sort_dir: Optional[str] = None,
        current_user: str = "sysadmin",
    ) -> PaginatedResponse[SetoranPajakListItemDTO]:
        pass

    @abstractmethod
    def create_sts(
        self,
        request: SetoranPajakCreateRequest,
        current_user: str,
    ) -> SetoranPajakCreateResponse:
        pass

    @abstractmethod
    def update_sts(
        self,
        idsts: int,
        request: SetoranPajakUpdateRequest,
        current_user: str,
    ) -> SetoranPajakUpdateResponse:
        pass

    @abstractmethod
    def delete_sts(self, idsts: int, current_user: str) -> None:
        pass

    @abstractmethod
    def get_detail(self, idsts: int) -> SetoranPajakDetailDTO:
        pass

    @abstractmethod
    def get_available_payments(self, idsts: int, tglbayar: Optional[str] = None) -> List[AvailablePaymentDTO]:
        pass

    @abstractmethod
    def save_details(
        self,
        idsts: int,
        request: SaveDetailRequest,
        current_user: str,
    ) -> SaveDetailResponse:
        pass

    @abstractmethod
    def update_detail(
        self,
        idsts: int,
        idstsdet: int,
        request: UpdateDetailRequest,
        current_user: str,
    ) -> None:
        pass

    @abstractmethod
    def delete_detail(self, idsts: int, idstsdet: int) -> None:
        pass

    @abstractmethod
    def get_bendahara_list(self, unit: int | tuple[int, ...] | None) -> List[BendaharaDTO]:
        pass

    @abstractmethod
    def get_pegawai_list(self, unit: int | tuple[int, ...] | None) -> List[PegawaiDTO]:
        pass

    @abstractmethod
    def get_cetak_data(
        self,
        idsts: int,
        format: str,
        is_add_an: bool,
        user_signature_id: Optional[int],
    ) -> CetakDTO:
        pass
