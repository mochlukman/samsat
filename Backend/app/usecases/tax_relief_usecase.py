from decimal import Decimal

from app.domain.repositories.tax_relief_repository import TaxReliefRepository


class TaxReliefUseCase:
    def __init__(self, repository: TaxReliefRepository):
        self.repository = repository

    def get_programs(self, active: bool | None = None):
        return self.repository.get_programs(active)

    def get_program(self, program_id: int):
        return self.repository.get_program(program_id)

    def create_program(self, payload: dict):
        return self.repository.create_program(payload)

    def update_program(self, program_id: int, payload: dict):
        program = self.repository.get_program(program_id)
        if program is None:
            return None
        start_date = payload.get("start_date", program.start_date)
        end_date = payload.get("end_date", program.end_date)
        if start_date > end_date:
            raise ValueError("Program start date must not be after end date")
        return self.repository.update_program(program_id, payload)

    def deactivate_program(self, program_id: int, updated_by: str | None = None) -> bool:
        return self.repository.deactivate_program(program_id, updated_by)

    def create_rule(self, program_id: int, payload: dict):
        if self.repository.get_program(program_id) is None:
            return None
        self._validate_rule(payload["relief_type"], payload["relief_value"])
        return self.repository.create_rule(program_id, payload)

    def get_rule(self, rule_id: int):
        return self.repository.get_rule(rule_id)

    def update_rule(self, rule_id: int, payload: dict):
        rule = self.repository.get_rule(rule_id)
        if rule is None:
            return None
        relief_type = payload.get("relief_type", rule.relief_type)
        relief_value = payload.get("relief_value", rule.relief_value)
        self._validate_rule(relief_type, relief_value)
        return self.repository.update_rule(rule_id, payload)

    def deactivate_rule(self, rule_id: int, updated_by: str | None = None) -> bool:
        return self.repository.deactivate_rule(rule_id, updated_by)

    @staticmethod
    def _validate_rule(relief_type: str, relief_value: Decimal) -> None:
        if relief_value < 0:
            raise ValueError("Relief value must not be negative")
        if relief_type == "DISCOUNT_PERCENT" and relief_value > 100:
            raise ValueError("Discount percentage must not exceed 100")