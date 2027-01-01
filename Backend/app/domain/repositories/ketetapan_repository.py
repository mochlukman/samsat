from abc import ABC, abstractmethod
from datetime import date
from typing import Optional

from app.schemas.ketetapan_schema import (
    CalculateAssessmentDendaResponse,
    CalculateDendaResponse,
    KetetapanDetailDTO,
    KetetapanListItemDTO,
    PaginatedResponse,
    UpdateDendaResponse,
)


class KetetapanRepository(ABC):

    @abstractmethod
    def get_ketetapan_list(
        self,
        nopol: Optional[str] = None,
        idkohir: Optional[str] = None,
        nokohir: Optional[str] = None,
        nomor_lama: Optional[str] = None,
        nama_pemilik: Optional[str] = None,
        tglpenetapan: Optional[str] = None,
        tgljatuhtempo: Optional[str] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 30,
        kode_wilayah: Optional[str] = None,
        tglproses_awal: Optional[date] = None,
        tglproses_akhir: Optional[date] = None,
        kdgroup: Optional[str] = None,
    ) -> PaginatedResponse[KetetapanListItemDTO]:
        pass

    @abstractmethod
    def get_ketetapan_detail(
        self, idpenetapan: int, *, kdgroup: str | None = None,
    ) -> Optional[KetetapanDetailDTO]:
        pass

    @abstractmethod
    def calculate_denda_pkb(
        self, idpenetapan: int, tgl_hitung: date
    ) -> CalculateDendaResponse:
        pass

    @abstractmethod
    def calculate_denda_swd(
        self, idpenetapan: int, tgl_hitung: date
    ) -> CalculateDendaResponse:
        pass

    @abstractmethod
    def calculate_denda(
        self, idpenetapan: int, tgl_hitung: date, *, kdgroup: str | None = None,
    ) -> CalculateAssessmentDendaResponse:
        pass

    @abstractmethod
    def update_denda(
        self,
        idpenetapan: int,
        denda,
        tgldenda,
        keterangan=None,
        current_user: str = "",
        *,
        kenaikan=None,
        jmlkurangbayar=None,
        penagih=None,
    ) -> UpdateDendaResponse:
        pass

    @abstractmethod
    def update_denda_pkb(
        self,
        idpenetapan: int,
        denda,
        tgldenda,
        keterangan=None,
        current_user: str = "",
        *,
        kenaikan=None,
        jmlkurangbayar=None,
        penagih=None,
    ) -> UpdateDendaResponse:
        pass

    @abstractmethod
    def delete_ketetapan(
        self,
        idpenetapan: int,
        current_user: str,
    ) -> None:
        pass
