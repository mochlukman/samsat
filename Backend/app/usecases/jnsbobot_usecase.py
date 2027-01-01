from typing import List
from decimal import Decimal

from app.domain.entities.jnsbobot import JnsBobot
from app.domain.repositories.jnsbobot_repository import JnsBobotRepository


class JnsBobotUseCase:

    def __init__(self, repository: JnsBobotRepository):
        self.repository = repository

    def get_all(self) -> List[JnsBobot]:
        return self.repository.get_all()

    def get_by_id(self, bobotid: int) -> JnsBobot | None:
        return self.repository.get_by_id(bobotid)

    def create(
        self,
        bobot: Decimal | None,
        created_by: str | None,
        updated_by: str | None,
    ) -> JnsBobot:
        jns_bobot = JnsBobot(
            bobotid=None,
            bobot=bobot,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(jns_bobot)

    def update(
        self,
        bobotid: int,
        bobot: Decimal | None,
        updated_by: str | None,
    ) -> JnsBobot | None:
        jns_bobot = JnsBobot(
            bobotid=bobotid,
            bobot=bobot,
            updated_by=updated_by,
        )
        return self.repository.update(bobotid, jns_bobot)

    def delete(self, bobotid: int) -> bool:
        return self.repository.delete(bobotid)
