from decimal import Decimal
from typing import List

from app.domain.entities.mastertarif import MasterTarif
from app.domain.repositories.mastertarif_repository import MasterTarifRepository


class MasterTarifUseCase:

    def __init__(self, repository: MasterTarifRepository):
        self.repository = repository

    def get_all(
        self,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
        idrekd: int | None = None,
    ) -> List[MasterTarif]:
        return self.repository.get_all(
            page=page,
            limit=limit,
            search=search,
            idrekd=idrekd,
        )

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
        idrekd: int | None = None,
    ) -> tuple[int, List[MasterTarif]]:
        return self.repository.get_paginated(
            page=page,
            limit=limit,
            search=search,
            idrekd=idrekd,
        )

    def get_by_id(self, idtarif: int) -> MasterTarif | None:
        return self.repository.get_by_id(idtarif)

    def create(
        self,
        kdjnstarif: str,
        namatarif: str | None = None,
        nilaitarif: Decimal | None = None,
        status: str | None = None,
        idmerk: int | None = None,
        tipe: str | None = None,
        thnbuat: int | None = None,
        bobot: Decimal | None = None,
        nilaijual: Decimal | None = None,
        kodebbm: str | None = None,
        cylinder: int | None = None,
        golbs: str | None = None,
        golum: str | None = None,
        kdumum: str | None = None,
        created_by: str | None = None,
        updated_by: str | None = None,
    ) -> MasterTarif:
        master_tarif = MasterTarif(
            idtarif=None,
            kdjnstarif=kdjnstarif,
            namatarif=namatarif,
            nilaitarif=nilaitarif,
            status=status,
            idmerk=idmerk,
            tipe=tipe,
            thnbuat=thnbuat,
            bobot=bobot,
            nilaijual=nilaijual,
            kodebbm=kodebbm,
            cylinder=cylinder,
            golbs=golbs,
            golum=golum,
            kdumum=kdumum,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(master_tarif)

    def update(
        self,
        idtarif: int,
        kdjnstarif: str | None,
        namatarif: str | None,
        nilaitarif: Decimal | None,
        status: str | None,
        idmerk: int | None,
        tipe: str | None,
        thnbuat: int | None,
        bobot: Decimal | None,
        nilaijual: Decimal | None,
        kodebbm: str | None,
        cylinder: int | None,
        golbs: str | None,
        golum: str | None,
        kdumum: str | None,
        updated_by: str | None,
    ) -> MasterTarif | None:
        master_tarif = MasterTarif(
            idtarif=idtarif,
            kdjnstarif=kdjnstarif,
            namatarif=namatarif,
            nilaitarif=nilaitarif,
            status=status,
            idmerk=idmerk,
            tipe=tipe,
            thnbuat=thnbuat,
            bobot=bobot,
            nilaijual=nilaijual,
            kodebbm=kodebbm,
            cylinder=cylinder,
            golbs=golbs,
            golum=golum,
            kdumum=kdumum,
            updated_by=updated_by,
        )
        return self.repository.update(idtarif, master_tarif)

    def delete(self, idtarif: int) -> bool:
        return self.repository.delete(idtarif)
