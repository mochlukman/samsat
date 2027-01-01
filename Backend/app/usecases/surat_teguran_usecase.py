from app.core.exceptions import UnprocessableEntityError
from app.domain.repositories.surat_teguran_repository import SuratTeguranRepository
from app.schemas.surat_teguran_schema import SuratTeguranSearchItemDTO


class SuratTeguranUsecase:
    def __init__(self, repository: SuratTeguranRepository):
        self.repository = repository

    def search_by_objekbadanno(
        self,
        objekbadanno: str,
        current_user: str,
    ) -> list[SuratTeguranSearchItemDTO]:
        normalized_objekbadanno = objekbadanno.strip()
        if not normalized_objekbadanno:
            raise UnprocessableEntityError(
                {"objekbadanno": "objekbadanno must not be empty"},
                message="Invalid search parameters",
            )
        return self.repository.search_by_objekbadanno(
            objekbadanno=normalized_objekbadanno,
            current_user=current_user,
        )