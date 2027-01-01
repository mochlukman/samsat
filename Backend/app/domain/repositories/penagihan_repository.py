from abc import ABC, abstractmethod
from datetime import date


class PenagihanRepository(ABC):
    @abstractmethod
    def search(self, field: str, value: str, page: int, limit: int, exact: bool) -> dict: ...

    @abstractmethod
    def get(self, key: int, lock: bool = False) -> dict | None: ...

    @abstractmethod
    def history(self, key: int) -> list[dict]: ...

    @abstractmethod
    def employees(self) -> list[dict]: ...

    @abstractmethod
    def report(self, start: date, end: date) -> list[dict]: ...

    @abstractmethod
    def write(self, key: int, letter_id: int | None, payload: dict | None, userid: str) -> dict | None: ...
