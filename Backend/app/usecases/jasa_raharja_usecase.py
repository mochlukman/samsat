from datetime import date

from app.domain.repositories.jasa_raharja_repository import JasaRaharjaRepository
from app.services import jasa_raharja as jr


class JasaRaharjaUseCase:
    def __init__(self, repository: JasaRaharjaRepository):
        self.repository = repository

    def get_options(self, area: int | None) -> list[dict]:
        regions = {}
        for row in self.repository.get_options(area):
            key = row["idkabkota"]
            region = regions.setdefault(key, dict(id=key, nama=row["nmkabkota"], bendahara=[]))
            if row["idbend"]:
                region["bendahara"].append(dict(id=row["idbend"], nama=row["nama"]))
        return list(regions.values())

    def get_payments(self, day: date, area: int, bend: int | None) -> list[dict]:
        if bend is not None and not any(
            row["idbend"] == bend for row in self.repository.get_options(area)
        ):
            raise ValueError("Wilayah atau bendahara tidak valid.")
        return self.repository.get_payments(day, area, bend)

    def get_history(self, area: int) -> list[dict]:
        return self.repository.get_history(area)

    def prepare_submission(self, day: date, office: str, rows: list[dict]) -> list[str]:
        annual, unit = self.repository.get_send_parameters()
        if not annual or not unit:
            raise RuntimeError("Parameter JR belum lengkap.")
        return [jr.payload(row, day, office, annual, unit)
                for row in jr.group_payments(rows, sending=True)]
