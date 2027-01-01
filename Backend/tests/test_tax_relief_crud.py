import unittest
from datetime import date
from decimal import Decimal
from unittest.mock import MagicMock

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import (
    TaxReliefProgram as TaxReliefProgramModel,
    TaxReliefRule as TaxReliefRuleModel,
)
from app.infrastructure.repositories.tax_relief_repository_impl import (
    TaxReliefRepositoryImpl,
)
from app.usecases.hitung_tarif_usecase import HitungTarifUseCase
from app.usecases.tax_relief_usecase import TaxReliefUseCase


class TaxReliefCrudTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        TaxReliefProgramModel.__table__.create(self.engine)
        TaxReliefRuleModel.__table__.create(self.engine)

    def tearDown(self):
        self.engine.dispose()

    def _usecase(self, session: Session) -> TaxReliefUseCase:
        return TaxReliefUseCase(TaxReliefRepositoryImpl(session))

    def test_program_and_rule_crud_persists_and_soft_deletes(self):
        with Session(self.engine) as session:
            usecase = self._usecase(session)
            program = usecase.create_program(
                {
                    "code": "PEMUTIHAN_2026",
                    "name": "Pemutihan 2026",
                    "description": "Relief denda kendaraan",
                    "start_date": date(2026, 10, 1),
                    "end_date": date(2026, 12, 31),
                    "active": True,
                    "priority": 10,
                    "allow_stacking": False,
                }
            )
            rule = usecase.create_rule(
                program.id,
                {
                    "component_code": "PKB",
                    "charge_type": "PENALTY",
                    "relief_type": "DISCOUNT_PERCENT",
                    "relief_value": Decimal("50"),
                    "priority": 10,
                    "active": True,
                },
            )
            self.assertIsNotNone(rule)
            program_id = program.id
            rule_id = rule.id

            updated_program = usecase.update_program(program_id, {"name": "Promo Oktober"})
            updated_rule = usecase.update_rule(rule_id, {"relief_value": Decimal("75")})
            self.assertEqual(updated_program.name, "Promo Oktober")
            self.assertEqual(updated_rule.relief_value, Decimal("75.00"))

        with Session(self.engine) as session:
            usecase = self._usecase(session)
            persisted = usecase.get_program(program_id)
            self.assertEqual(persisted.code, "PEMUTIHAN_2026")
            self.assertEqual(persisted.rules[0].relief_value, Decimal("75.00"))
            self.assertTrue(usecase.deactivate_rule(rule_id, "operator"))
            self.assertTrue(usecase.deactivate_program(program_id, "operator"))

        with Session(self.engine) as session:
            persisted = self._usecase(session).get_program(program_id)
            self.assertFalse(persisted.active)
            self.assertFalse(persisted.rules[0].active)

    def test_partial_updates_validate_combined_rule_and_program_values(self):
        with Session(self.engine) as session:
            usecase = self._usecase(session)
            program = usecase.create_program(
                {
                    "code": "VALIDATION",
                    "name": "Validation",
                    "start_date": date(2026, 10, 1),
                    "end_date": date(2026, 12, 31),
                }
            )
            rule = usecase.create_rule(
                program.id,
                {
                    "component_code": "PKB",
                    "charge_type": "PENALTY",
                    "relief_type": "DISCOUNT_PERCENT",
                    "relief_value": Decimal("50"),
                },
            )

            with self.assertRaises(ValueError):
                usecase.update_program(program.id, {"start_date": date(2027, 1, 1)})
            with self.assertRaises(ValueError):
                usecase.update_rule(rule.id, {"relief_value": Decimal("150")})

            self.assertEqual(usecase.get_program(program.id).start_date, date(2026, 10, 1))
            self.assertEqual(usecase.get_rule(rule.id).relief_value, Decimal("50.00"))

    def test_selected_database_program_converts_to_calculator_configuration(self):
        with Session(self.engine) as session:
            repository = TaxReliefRepositoryImpl(session)
            usecase = self._usecase(session)
            program = usecase.create_program(
                {
                    "code": "DATABASE_PROMO",
                    "name": "Database Promo",
                    "start_date": date(2026, 10, 1),
                    "end_date": date(2026, 12, 31),
                    "active": True,
                }
            )
            usecase.create_rule(
                program.id,
                {
                    "component_code": "PKB",
                    "charge_type": "PENALTY",
                    "relief_type": "DISCOUNT_PERCENT",
                    "relief_value": Decimal("50"),
                    "active": True,
                },
            )

            calculator_usecase = HitungTarifUseCase(MagicMock(), repository)
            selected = calculator_usecase._get_tax_relief_programs(
                program.id,
                date(2026, 10, 1),
            )

            self.assertEqual(len(selected), 1)
            self.assertEqual(selected[0].code, "DATABASE_PROMO")
            self.assertEqual(selected[0].rules[0].component_code, "PKB")
            self.assertEqual(selected[0].rules[0].relief_value, Decimal("50.00"))


if __name__ == "__main__":
    unittest.main()