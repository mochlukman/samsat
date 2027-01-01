from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.transpembayaran import TransPembayaran


class TransPembayaranRepository(ABC):

    @abstractmethod
    def get_all(self) -> List[TransPembayaran]:
        pass

    @abstractmethod
    def get_by_id(self, idbayar: int) -> Optional[TransPembayaran]:
        pass

    @abstractmethod
    def create(self, trans_pembayaran: TransPembayaran) -> TransPembayaran:
        pass

    @abstractmethod
    def update(
        self, idbayar: int, trans_pembayaran: TransPembayaran
    ) -> Optional[TransPembayaran]:
        pass

    @abstractmethod
    def delete(self, idbayar: int) -> bool:
        pass

