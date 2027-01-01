from app.domain.repositories.report_repository import ReportRepository


class ReportUseCase:
    def __init__(self, repository: ReportRepository):
        self.repository = repository

    def get_sample_report(self) -> list[dict]:
        return self.repository.get_sample_report()

    def get_sample_report_masterwp(self, idkabkota: int | None = None) -> list[dict]:
        return self.repository.get_sample_report_masterwp(idkabkota=idkabkota)

    def get_report_by_idwp(self, idwp: int) -> dict | None:
        return self.repository.get_report_by_idwp(idwp)
