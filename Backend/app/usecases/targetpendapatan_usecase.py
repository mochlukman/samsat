from typing import List
from decimal import Decimal

from app.domain.entities.targetpendapatan import TargetPendapatan
from app.domain.repositories.targetpendapatan_repository import (
    TargetPendapatanRepository,
)


class TargetPendapatanUseCase:

    def __init__(self, repository: TargetPendapatanRepository):
        self.repository = repository

    def get_all(self) -> List[TargetPendapatan]:
        return self.repository.get_all()

    def get_by_id(self, idtargetd: int) -> TargetPendapatan | None:
        return self.repository.get_by_id(idtargetd)

    def create(
        self,
        idjnsd: int,
        tahun: int,
        targetnilai: Decimal | None = None,
        status: str | None = None,
        created_by: str | None = None,
        updated_by: str | None = None,
    ) -> TargetPendapatan:
        target_pendapatan = TargetPendapatan(
            idtargetd=None,
            idjnsd=idjnsd,
            tahun=tahun,
            targetnilai=targetnilai,
            status=status,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(target_pendapatan)

    def update(
        self,
        idtargetd: int,
        idjnsd: int | None,
        tahun: int | None,
        targetnilai: Decimal | None,
        status: str | None,
        updated_by: str | None,
    ) -> TargetPendapatan | None:
        target_pendapatan = TargetPendapatan(
            idtargetd=idtargetd,
            idjnsd=idjnsd,
            tahun=tahun,
            targetnilai=targetnilai,
            status=status,
            updated_by=updated_by,
        )
        return self.repository.update(idtargetd, target_pendapatan)

    def delete(self, idtargetd: int) -> bool:
        return self.repository.delete(idtargetd)
