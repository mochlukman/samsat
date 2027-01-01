from app.domain.repositories.report_repository import ReportRepository


class ReportUseCase:
    def __init__(self, repository: ReportRepository):
        self.repository = repository

    def get_upt_summary(self, allowed: set[str]) -> list[dict]:
        rows = self.repository.get_upt_summary()
        return [
            {key: value for key, value in row.items()
             if key in {"idupt", "upt", "tanggal"} or key in allowed}
            for row in rows if row["idupt"] is not None or "kendaraan" in allowed or "menunggak" in allowed
        ]

    def get_sample_report(self) -> list[dict]:
        return self.repository.get_sample_report()

    def get_sample_report_masterwp(self, idkabkota: int | None = None) -> list[dict]:
        return self.repository.get_sample_report_masterwp(idkabkota=idkabkota)

    def get_report_by_idwp(self, idwp: int) -> dict | None:
        return self.repository.get_report_by_idwp(idwp)
