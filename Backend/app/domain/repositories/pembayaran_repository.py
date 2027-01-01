from abc import ABC, abstractmethod
from typing import Optional

from app.schemas.pembayaran_schema import (
    PaginatedResponse,
    PembayaranDetailDTO,
    PembayaranListItemDTO,
    ProcessPembayaranRequest,
    ProcessPembayaranResponse,
    ValidasiResponse,
    CetakPembayaranRequest,
    SynchronizePembayaranRequest,
    UpdateNoseriRequest,
)


class PembayaranRepository(ABC):

    @abstractmethod
    def get_pembayaran_list(
        self,
        nopol: Optional[str] = None,
        nokohir: Optional[str] = None,
        nomor_lama: Optional[str] = None,
        nama_pemilik: Optional[str] = None,
        tglpenetapan: Optional[str] = None,
        tgljatuhtempo: Optional[str] = None,
        tglbayar: Optional[str] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PembayaranListItemDTO]:
        pass

    @abstractmethod
    def get_pembayaran_detail(
        self,
        idpenetapan: int,
        current_user: Optional[str] = None,
        is_calculate_all_skp: bool = False,
    ) -> Optional[PembayaranDetailDTO]:
        pass

    @abstractmethod
    def validasi_polisi(
        self,
        idpenetapan: int,
        current_user: str,
    ) -> ValidasiResponse:
        pass

    @abstractmethod
    def process_pembayaran(
        self,
        request: ProcessPembayaranRequest,
        current_user: str,
    ) -> ProcessPembayaranResponse:
        pass

    @abstractmethod
    def batal_pembayaran(
        self,
        idpenetapan: int,
        current_user: str,
    ) -> None:
        pass

    @abstractmethod
    def cetak_pembayaran(
        self,
        request: CetakPembayaranRequest,
    ) -> PembayaranDetailDTO:
        pass

    @abstractmethod
    def sinkronisasi_bank(
        self,
        request: SynchronizePembayaranRequest,
    ) -> None:
        pass

    @abstractmethod
    def update_noseri(
        self,
        request: UpdateNoseriRequest,
        current_user: str,
    ) -> None:
        pass
