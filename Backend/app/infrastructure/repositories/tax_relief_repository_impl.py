from sqlalchemy.orm import Session, selectinload

from app.domain.repositories.tax_relief_repository import TaxReliefRepository
from app.infrastructure.orm.models import (
    TaxReliefProgram as TaxReliefProgramModel,
    TaxReliefRule as TaxReliefRuleModel,
)


class TaxReliefRepositoryImpl(TaxReliefRepository):
    def __init__(self, db: Session):
        self.db = db

    def get_programs(self, active: bool | None = None):
        query = self.db.query(TaxReliefProgramModel).options(
            selectinload(TaxReliefProgramModel.rules)
        )
        if active is not None:
            query = query.filter(TaxReliefProgramModel.active.is_(active))
        return query.order_by(
            TaxReliefProgramModel.priority.asc(), TaxReliefProgramModel.id.asc()
        ).all()

    def get_program(self, program_id: int):
        return (
            self.db.query(TaxReliefProgramModel)
            .options(selectinload(TaxReliefProgramModel.rules))
            .filter(TaxReliefProgramModel.id == program_id)
            .first()
        )

    def create_program(self, payload: dict):
        program = TaxReliefProgramModel(**payload)
        self.db.add(program)
        self.db.commit()
        return self.get_program(program.id)

    def update_program(self, program_id: int, payload: dict):
        program = self.get_program(program_id)
        if program is None:
            return None
        for field, value in payload.items():
            setattr(program, field, value)
        self.db.commit()
        return self.get_program(program_id)

    def deactivate_program(self, program_id: int, updated_by: str | None = None) -> bool:
        program = self.get_program(program_id)
        if program is None:
            return False
        program.active = False
        if updated_by is not None:
            program.updated_by = updated_by
        self.db.commit()
        return True

    def get_rule(self, rule_id: int):
        return (
            self.db.query(TaxReliefRuleModel)
            .filter(TaxReliefRuleModel.id == rule_id)
            .first()
        )

    def create_rule(self, program_id: int, payload: dict):
        rule = TaxReliefRuleModel(program_id=program_id, **payload)
        self.db.add(rule)
        self.db.commit()
        self.db.refresh(rule)
        return rule

    def update_rule(self, rule_id: int, payload: dict):
        rule = self.get_rule(rule_id)
        if rule is None:
            return None
        for field, value in payload.items():
            setattr(rule, field, value)
        self.db.commit()
        self.db.refresh(rule)
        return rule

    def deactivate_rule(self, rule_id: int, updated_by: str | None = None) -> bool:
        rule = self.get_rule(rule_id)
        if rule is None:
            return False
        rule.active = False
        if updated_by is not None:
            rule.updated_by = updated_by
        self.db.commit()
        return True