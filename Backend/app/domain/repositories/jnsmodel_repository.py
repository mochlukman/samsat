from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.jnsmodel import JnsModel


class JnsModelRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[JnsModel]:
        pass

    @abstractmethod
    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ) -> tuple[int, List[JnsModel]]:
        pass

    @abstractmethod
    def get_by_id(self, modelid: str) -> Optional[JnsModel]:
        pass

    @abstractmethod
    def create(self, jns_model: JnsModel) -> JnsModel:
        pass

    @abstractmethod
    def update(self, modelid: str, jns_model: JnsModel) -> Optional[JnsModel]:
        pass

    @abstractmethod
    def delete(self, modelid: str) -> bool:
        pass
