import unittest
from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

from app.services.tax_calculator import (
    ChargeType,
    ReliefType,
    TaxCalculator,
    TaxComponentCode,
    TaxReliefProgram,
    TaxReliefRule,
)


class TaxCalculatorTests(unittest.TestCase):
    def test_plate_taxes_apply_opsen_only_to_eligible_years(self):
        plate = SimpleNamespace(
            kdplat="H", numpkb=Decimal("1.5"), opsnumpkb=Decimal("1.2"), minnumpkb=Decimal("24.7"),
            opspkb=Decimal("66"), numbbn1=Decimal("12.5"), opsnumbbn1=Decimal("12"),
            minnumbbn1=Decimal("37"), opsbbn=Decimal("66"),
        )
        taxes = TaxCalculator.calculate_plate_taxes(
            plate=plate, njkb=Decimal("11900000"), bobot=Decimal("1"), ownership_number=1,
            period_start=date(2024, 1, 1), period_end=date(2026, 1, 1),
            pkb_enabled=True, bbn1_enabled=True, bbn2_enabled=False, pkb_rates={},
        )

        self.assertEqual(taxes.pkb_provincial, Decimal("286028"))
        self.assertEqual(taxes.opsen_pkb, Decimal("70968"))
        self.assertEqual(taxes.bbnkb_provincial, Decimal("1487500"))
        self.assertEqual(taxes.opsen_bbnkb, Decimal("0"))

    def _calculate_sample(self, relief_programs=None):
        return TaxCalculator.calculate(
            njkb=Decimal("200000000"),
            bobot=Decimal("1"),
            ownership_number=1,
            year_count=1,
            remaining_months=0,
            stnk_due_date=date(2024, 1, 2),
            skp_due_date=None,
            calculation_date=date(2024, 3, 1),
            swd_tariffs={"12": Decimal("140000")},
            pnbp_tariffs={"Penerbitan STNK": Decimal("200000")},
            pkb_enabled=True,
            bbn1_enabled=False,
            bbn2_enabled=False,
            swd_enabled=True,
            stnk_enabled=True,
            tnkb_enabled=False,
            relief_programs=relief_programs,
        )

    @patch("app.services.tax_calculator.logger.warning")
    def test_warns_when_required_swdkllj_tariff_is_missing(self, warning):
        TaxCalculator.calculate_swdkllj({}, Decimal("1"), 0)

        warning.assert_called_once_with("SWDKLLJ annual tariff '12' was not found")

    @patch("app.services.tax_calculator.logger.warning")
    def test_warns_when_pnbp_fee_is_missing(self, warning):
        TaxCalculator._admin_tariff({}, "Penerbitan STNK")

        warning.assert_called_once_with("PNBP tariff '%s' was not found", "Penerbitan STNK")

    def test_calculates_tax_breakdown_with_penalties(self):
        result = TaxCalculator.calculate(
            njkb=Decimal("200000000"),
            bobot=Decimal("1"),
            ownership_number=1,
            year_count=1,
            remaining_months=0,
            stnk_due_date=date(2024, 1, 2),
            skp_due_date=None,
            calculation_date=date(2024, 3, 1),
            swd_tariffs={"12": Decimal("140000")},
            pnbp_tariffs={
                "Penerbitan STNK": Decimal("200000"),
                "Penerbitan TNKB": Decimal("100000"),
            },
            pkb_enabled=True,
            bbn1_enabled=False,
            bbn2_enabled=False,
            swd_enabled=True,
            stnk_enabled=True,
            tnkb_enabled=False,
        )

        self.assertEqual(result.pokok_pkb, Decimal("3000000"))
        self.assertEqual(result.denda_pkb, Decimal("120000"))
        self.assertEqual(result.pokok_swdkllj, Decimal("140000"))
        self.assertEqual(result.denda_swdkllj, Decimal("34250"))
        self.assertEqual(result.admin_stnk, Decimal("200000"))
        self.assertEqual(result.jumlah_tagihan, Decimal("3494250"))

    def test_overdue_skp_is_not_masked_by_future_stnk_date(self):
        result = TaxCalculator.calculate(
            njkb=Decimal("84150000"),
            bobot=Decimal("1.085"),
            ownership_number=1,
            year_count=1,
            remaining_months=0,
            stnk_due_date=date(2028, 4, 26),
            skp_due_date=date(2024, 4, 26),
            calculation_date=date(2026, 9, 29),
            swd_tariffs={"12": Decimal("140000")},
            pnbp_tariffs={},
            pkb_enabled=True,
            bbn1_enabled=False,
            bbn2_enabled=False,
            swd_enabled=True,
            stnk_enabled=False,
            tnkb_enabled=False,
        )

        self.assertEqual(result.denda_pkb, Decimal("328690"))
        self.assertEqual(result.denda_swdkllj, Decimal("100000"))

    def test_bbnkb_penalty_caps_months_at_twelve(self):
        result = TaxCalculator.calculate(
            njkb=Decimal("200000000"),
            bobot=Decimal("1"),
            ownership_number=1,
            year_count=1,
            remaining_months=0,
            stnk_due_date=date(2023, 1, 1),
            skp_due_date=None,
            calculation_date=date(2024, 7, 2),
            swd_tariffs={},
            pnbp_tariffs={},
            pkb_enabled=False,
            bbn1_enabled=True,
            bbn2_enabled=False,
            swd_enabled=False,
            stnk_enabled=False,
            tnkb_enabled=False,
        )

        self.assertEqual(result.pokok_bbnkb, Decimal("25000000"))
        self.assertEqual(result.denda_bbnkb, Decimal("6000000"))

    def test_partial_swdkllj_tariff_and_rate_fallback(self):
        self.assertEqual(
            TaxCalculator.calculate_swdkllj(
                {"02": Decimal("8000"), "12": Decimal("140000")},
                Decimal("3"),
                2,
            ),
            Decimal("288000"),
        )
        self.assertEqual(
            TaxCalculator.calculate_annual_pkb(
                Decimal("200000000"), Decimal("1"), 10
            ),
            Decimal("8750000"),
        )
        self.assertEqual(
            TaxCalculator.calculate_annual_pkb(
                Decimal("200000000"),
                Decimal("1"),
                2,
                {1: Decimal("0.01"), 2: Decimal("0.04")},
            ),
            Decimal("8000000"),
        )

    def test_tax_relief_is_opt_in_and_preserves_original_amounts(self):
        normal_result = self._calculate_sample()
        program = TaxReliefProgram(
            id=1,
            code="PEMUTIHAN_2024",
            name="Pemutihan 2024",
            start_date=date(2024, 1, 1),
            end_date=date(2024, 12, 31),
            rules=(
                TaxReliefRule(
                    id=1,
                    component_code=TaxComponentCode.PKB,
                    charge_type=ChargeType.PENALTY,
                    relief_type=ReliefType.WAIVE,
                    relief_value=Decimal("100"),
                ),
            ),
        )

        relieved_result = self._calculate_sample([program])

        self.assertEqual(normal_result.applied_reliefs, ())
        self.assertEqual(normal_result.jumlah_tagihan_payable, normal_result.jumlah_tagihan)
        self.assertEqual(relieved_result.denda_pkb, normal_result.denda_pkb)
        self.assertEqual(relieved_result.jumlah_tagihan, normal_result.jumlah_tagihan)
        self.assertEqual(
            relieved_result.jumlah_tagihan_payable,
            normal_result.jumlah_tagihan - normal_result.denda_pkb,
        )
        self.assertEqual(len(relieved_result.applied_reliefs), 1)
        self.assertEqual(
            relieved_result.applied_reliefs[0].relief_amount,
            normal_result.denda_pkb,
        )

    def test_relief_uses_priority_stacking_and_caps_discount_amount(self):
        primary = TaxReliefProgram(
            id=1,
            code="PRIMARY",
            name="Primary",
            start_date=date(2024, 1, 1),
            end_date=date(2024, 12, 31),
            priority=10,
            allow_stacking=True,
            rules=(
                TaxReliefRule(
                    id=1,
                    component_code=TaxComponentCode.PKB,
                    charge_type=ChargeType.PENALTY,
                    relief_type=ReliefType.DISCOUNT_PERCENT,
                    relief_value=Decimal("50"),
                ),
            ),
        )
        secondary = TaxReliefProgram(
            id=2,
            code="SECONDARY",
            name="Secondary",
            start_date=date(2024, 1, 1),
            end_date=date(2024, 12, 31),
            priority=20,
            allow_stacking=True,
            rules=(
                TaxReliefRule(
                    id=2,
                    component_code=TaxComponentCode.SWDKLLJ,
                    charge_type=ChargeType.PENALTY,
                    relief_type=ReliefType.DISCOUNT_AMOUNT,
                    relief_value=Decimal("999999"),
                ),
            ),
        )
        inapplicable = TaxReliefProgram(
            id=3,
            code="INAPPLICABLE",
            name="Inapplicable",
            start_date=date(2024, 1, 1),
            end_date=date(2024, 12, 31),
            priority=5,
            rules=(
                TaxReliefRule(
                    id=3,
                    component_code=TaxComponentCode.TNKB,
                    charge_type=ChargeType.PRINCIPAL,
                    relief_type=ReliefType.WAIVE,
                    relief_value=Decimal("100"),
                ),
            ),
        )

        result = self._calculate_sample([secondary, primary, inapplicable])

        self.assertEqual(
            [relief.program_code for relief in result.applied_reliefs],
            ["PRIMARY", "SECONDARY"],
        )
        self.assertEqual(
            result.applied_reliefs[1].relief_amount,
            result.denda_swdkllj,
        )
        self.assertEqual(result.jumlah_tagihan_payable, Decimal("3400000"))


if __name__ == "__main__":
    unittest.main()
