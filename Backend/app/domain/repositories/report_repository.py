from abc import ABC, abstractmethod


class ReportRepository(ABC):
    @abstractmethod
    def get_upt_summary(self) -> list[dict]:
        pass

    @abstractmethod
    def get_sample_report(self) -> list[dict]:
        pass

    @abstractmethod
    def get_sample_report_masterwp(self, idkabkota: int | None = None) -> list[dict]:
        pass

    @abstractmethod
    def get_report_by_idwp(self, idwp: int) -> dict | None:
        pass
