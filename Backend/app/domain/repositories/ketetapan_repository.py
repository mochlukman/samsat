from abc import ABC, abstractmethod
from typing import Optional

from app.schemas.ketetapan_schema import (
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
        limit: int = 10,
    ) -> PaginatedResponse[KetetapanListItemDTO]:
        pass

    @abstractmethod
    def get_ketetapan_detail(
        self, idpenetapan: int
    ) -> Optional[KetetapanDetailDTO]:
        pass

    @abstractmethod
    def update_denda(
        self,
        idpenetapan: int,
        denda,
        tgldenda,
        keterangan=None,
        current_user: str = "",
    ) -> UpdateDendaResponse:
        pass

    @abstractmethod
    def delete_ketetapan(
        self,
        idpenetapan: int,
        current_user: str,
    ) -> None:
        pass
