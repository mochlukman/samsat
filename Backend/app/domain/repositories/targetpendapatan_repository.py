from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.targetpendapatan import TargetPendapatan


class TargetPendapatanRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[TargetPendapatan]:
        pass

    @abstractmethod
    def get_by_id(self, idtargetd: int) -> Optional[TargetPendapatan]:
        pass

    @abstractmethod
    def create(self, target_pendapatan: TargetPendapatan) -> TargetPendapatan:
        pass

    @abstractmethod
    def update(
        self,
        idtargetd: int,
        target_pendapatan: TargetPendapatan,
    ) -> Optional[TargetPendapatan]:
        pass

    @abstractmethod
    def delete(self, idtargetd: int) -> bool:
        pass
