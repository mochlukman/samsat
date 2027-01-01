from abc import ABC, abstractmethod
from datetime import date
from decimal import Decimal


class JasaRaharjaRepository(ABC):
    @abstractmethod
    def get_options(self, area: int | None) -> list[dict]:
        pass

    @abstractmethod
    def get_payments(self, day: date, area: int, bend: int | None) -> list[dict]:
        pass

    @abstractmethod
    def get_history(self, area: int) -> list[dict]:
        pass

    @abstractmethod
    def get_send_parameters(self) -> tuple[set[Decimal], str | None]:
        pass
