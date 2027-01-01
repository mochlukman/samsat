from abc import ABC, abstractmethod

from app.schemas.surat_teguran_schema import SuratTeguranSearchItemDTO


class SuratTeguranRepository(ABC):
    @abstractmethod
    def search_by_objekbadanno(
        self,
        objekbadanno: str,
        current_user: str,
    ) -> list[SuratTeguranSearchItemDTO]:
        raise NotImplementedError