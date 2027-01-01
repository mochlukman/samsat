from abc import ABC, abstractmethod
from collections.abc import Mapping, Sequence
from datetime import date


class PengajuanRepository(ABC):
    name: str

    @abstractmethod
    def outgoing(self) -> Sequence[Mapping]: ...

    @abstractmethod
    def search(self, field: str, value: str, start: date | None, end: date | None) -> Sequence[Mapping]: ...

    @abstractmethod
    def review(self, key: int, lock: bool = False) -> Mapping | None: ...

    @abstractmethod
    def account_components(self, key: int) -> set[str]: ...

    @abstractmethod
    def insert(self, key: int) -> int: ...

    @abstractmethod
    def cancel(self, request_id: int) -> bool: ...
