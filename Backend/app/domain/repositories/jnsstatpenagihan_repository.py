from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.jnsstatpenagihan import JnsStatPenagihan


class JnsStatPenagihanRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[JnsStatPenagihan]:
        pass

    @abstractmethod
    def get_by_id(self, kdststagih: str) -> Optional[JnsStatPenagihan]:
        pass

    @abstractmethod
    def create(self, jns_stat_penagihan: JnsStatPenagihan) -> JnsStatPenagihan:
        pass

    @abstractmethod
    def update(
        self, kdststagih: str, jns_stat_penagihan: JnsStatPenagihan
    ) -> Optional[JnsStatPenagihan]:
        pass

    @abstractmethod
    def delete(self, kdststagih: str) -> bool:
        pass