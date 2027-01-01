from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.jnsbobot import JnsBobot


class JnsBobotRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[JnsBobot]:
        pass

    @abstractmethod
    def get_by_id(self, bobotid: int) -> Optional[JnsBobot]:
        pass

    @abstractmethod
    def create(self, jns_bobot: JnsBobot) -> JnsBobot:
        pass

    @abstractmethod
    def update(self, bobotid: int, jns_bobot: JnsBobot) -> Optional[JnsBobot]:
        pass

    @abstractmethod
    def delete(self, bobotid: int) -> bool:
        pass
