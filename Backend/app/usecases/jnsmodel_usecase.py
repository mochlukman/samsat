from typing import List

from app.domain.entities.jnsmodel import JnsModel
from app.domain.repositories.jnsmodel_repository import JnsModelRepository


class JnsModelUseCase:

    def __init__(self, repository: JnsModelRepository):
        self.repository = repository

    def get_all(self) -> List[JnsModel]:
        return self.repository.get_all()

    def get_paginated(
        self,
        *,
        page: int = 1,
        limit: int = 20,
        search: str | None = None,
    ) -> tuple[int, List[JnsModel]]:
        return self.repository.get_paginated(page=page, limit=limit, search=search)

    def get_by_id(self, modelid: str) -> JnsModel | None:
        return self.repository.get_by_id(modelid)

    def create(
        self,
        modelid: str,
        model: str,
        katid: str,
        kdranmor: str | None,
        created_by: str | None,
        updated_by: str | None,
    ) -> JnsModel:
        jns_model = JnsModel(
            modelid=modelid,
            model=model,
            katid=katid,
            kdranmor=kdranmor,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(jns_model)

    def update(
        self,
        modelid: str,
        model: str | None,
        katid: str | None,
        kdranmor: str | None,
        updated_by: str | None,
    ) -> JnsModel | None:
        jns_model = JnsModel(
            modelid=modelid,
            model=model,
            katid=katid,
            kdranmor=kdranmor,
            updated_by=updated_by,
        )
        return self.repository.update(modelid, jns_model)

    def delete(self, modelid: str) -> bool:
        return self.repository.delete(modelid)
