from decimal import Decimal
from typing import List

from app.domain.entities.infopemda import InfoPemda
from app.domain.repositories.infopemda_repository import InfoPemdaRepository


class InfoPemdaUseCase:

    def __init__(self, repository: InfoPemdaRepository):
        self.repository = repository

    def get_all(self) -> List[InfoPemda]:
        return self.repository.get_all()

    def get_by_id(self, pemdaid: str) -> InfoPemda | None:
        return self.repository.get_by_id(pemdaid)

    def create(
        self,
        pemdaid: str,
        nomor: int,
        namaparam: str,
        paramvalue: str | None = None,
        paramnumvalue: Decimal | None = None,
        unit: str | None = None,
        isvisible: str | None = None,
        isupdateable: str | None = None,
        created_by: str | None = None,
        updated_by: str | None = None,
    ) -> InfoPemda:
        info_pemda = InfoPemda(
            pemdaid=pemdaid,
            nomor=nomor,
            namaparam=namaparam,
            paramvalue=paramvalue,
            paramnumvalue=paramnumvalue,
            unit=unit,
            isvisible=isvisible,
            isupdateable=isupdateable,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(info_pemda)

    def update(
        self,
        pemdaid: str,
        nomor: int | None,
        namaparam: str | None,
        paramvalue: str | None,
        paramnumvalue: Decimal | None,
        unit: str | None,
        isvisible: str | None,
        isupdateable: str | None,
        updated_by: str | None,
    ) -> InfoPemda | None:
        info_pemda = InfoPemda(
            pemdaid=pemdaid,
            nomor=nomor,
            namaparam=namaparam,
            paramvalue=paramvalue,
            paramnumvalue=paramnumvalue,
            unit=unit,
            isvisible=isvisible,
            isupdateable=isupdateable,
            updated_by=updated_by,
        )
        return self.repository.update(pemdaid, info_pemda)

    def delete(self, pemdaid: str) -> bool:
        return self.repository.delete(pemdaid)
