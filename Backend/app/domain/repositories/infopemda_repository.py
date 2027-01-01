from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.infopemda import InfoPemda


class InfoPemdaRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[InfoPemda]:
        pass

    @abstractmethod
    def get_by_id(self, pemdaid: str) -> Optional[InfoPemda]:
        pass

    @abstractmethod
    def create(self, info_pemda: InfoPemda) -> InfoPemda:
        pass

    @abstractmethod
    def update(self, pemdaid: str, info_pemda: InfoPemda) -> Optional[InfoPemda]:
        pass

    @abstractmethod
    def delete(self, pemdaid: str) -> bool:
        pass
