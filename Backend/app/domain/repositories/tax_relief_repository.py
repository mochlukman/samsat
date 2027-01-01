from abc import ABC, abstractmethod
from typing import Any


class TaxReliefRepository(ABC):
    @abstractmethod
    def get_programs(self, active: bool | None = None) -> list[Any]:
        raise NotImplementedError

    @abstractmethod
    def get_program(self, program_id: int) -> Any | None:
        raise NotImplementedError

    @abstractmethod
    def create_program(self, payload: dict) -> Any:
        raise NotImplementedError

    @abstractmethod
    def update_program(self, program_id: int, payload: dict) -> Any | None:
        raise NotImplementedError

    @abstractmethod
    def deactivate_program(self, program_id: int, updated_by: str | None = None) -> bool:
        raise NotImplementedError

    @abstractmethod
    def get_rule(self, rule_id: int) -> Any | None:
        raise NotImplementedError

    @abstractmethod
    def create_rule(self, program_id: int, payload: dict) -> Any:
        raise NotImplementedError

    @abstractmethod
    def update_rule(self, rule_id: int, payload: dict) -> Any | None:
        raise NotImplementedError

    @abstractmethod
    def deactivate_rule(self, rule_id: int, updated_by: str | None = None) -> bool:
        raise NotImplementedError