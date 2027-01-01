from dataclasses import dataclass, replace
from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import logging
from typing import TYPE_CHECKING, Mapping, Sequence, TypeVar

if TYPE_CHECKING:
    from app.infrastructure.orm.models import JnsPlat

DEFAULT_PKB_RATES = {
    1: Decimal("0.015"),
    2: Decimal("0.025"),
    3: Decimal("0.03125"),
    4: Decimal("0.0375"),
    5: Decimal("0.04375"),
}
ZERO = Decimal("0")
ONE_RUPIAH = Decimal("1")
HUNDRED = Decimal("100")
OPSEN_START_YEAR = 2025
SWDKLLJ_TICKET = Decimal("3000")
STNK_TARIFF_NAME = "Penerbitan STNK"
TNKB_TARIFF_NAME = "Penerbitan TNKB"
TariffValue = TypeVar("TariffValue")
logger = logging.getLogger(__name__)


class TaxComponentCode:
    PKB = "PKB"
    BBNKB = "BBNKB"
    SWDKLLJ = "SWDKLLJ"
    STNK = "STNK"
    TNKB = "TNKB"


class ChargeType:
    PRINCIPAL = "PRINCIPAL"
    PENALTY = "PENALTY"


class ReliefType:
    DISCOUNT_PERCENT = "DISCOUNT_PERCENT"
    DISCOUNT_AMOUNT = "DISCOUNT_AMOUNT"
    WAIVE = "WAIVE"


@dataclass(frozen=True)
class TaxReliefRule:
    id: int
    component_code: str
    charge_type: str
    relief_type: str
    relief_value: Decimal
    priority: int = 100
    active: bool = True

    def __post_init__(self) -> None:
        components = {
            TaxComponentCode.PKB,
            TaxComponentCode.BBNKB,
            TaxComponentCode.SWDKLLJ,
            TaxComponentCode.STNK,
            TaxComponentCode.TNKB,
        }
        if self.component_code not in components:
            raise ValueError(f"Unknown tax component: {self.component_code}")
        if self.charge_type not in {ChargeType.PRINCIPAL, ChargeType.PENALTY}:
            raise ValueError(f"Unknown charge type: {self.charge_type}")
        if self.relief_type not in {
            ReliefType.DISCOUNT_PERCENT,
            ReliefType.DISCOUNT_AMOUNT,
            ReliefType.WAIVE,
        }:
            raise ValueError(f"Unknown relief type: {self.relief_type}")
        if self.relief_value < ZERO:
            raise ValueError("Relief value must not be negative")
        if (
            self.relief_type == ReliefType.DISCOUNT_PERCENT
            and self.relief_value > Decimal("100")
        ):
            raise ValueError("Discount percentage must not exceed 100")


@dataclass(frozen=True)
class TaxReliefProgram:
    id: int
    code: str
    name: str
    start_date: date
    end_date: date
    rules: tuple[TaxReliefRule, ...]
    active: bool = True
    priority: int = 100
    allow_stacking: bool = False

    def __post_init__(self) -> None:
        if self.start_date > self.end_date:
            raise ValueError("Program start date must not be after end date")


@dataclass(frozen=True)
class AppliedRelief:
    program_id: int
    program_code: str
    program_name: str
    rule_id: int
    component_code: str
    charge_type: str
    relief_type: str
    relief_value: Decimal
    original_amount: Decimal
    relief_amount: Decimal
    payable_amount: Decimal


@dataclass(frozen=True)
class TaxComponentResult:
    component_code: str
    principal: Decimal
    penalty: Decimal
    principal_relief: Decimal = ZERO
    penalty_relief: Decimal = ZERO

    @property
    def principal_payable(self) -> Decimal:
        return max(ZERO, self.principal - self.principal_relief)

    @property
    def penalty_payable(self) -> Decimal:
        return max(ZERO, self.penalty - self.penalty_relief)

    @property
    def payable(self) -> Decimal:
        return self.principal_payable + self.penalty_payable


@dataclass(frozen=True)
class TaxCalculationResult:
    pokok_pkb: Decimal
    pokok_bbnkb: Decimal
    pokok_swdkllj: Decimal
    admin_stnk: Decimal
    admin_tnkb: Decimal
    denda_pkb: Decimal
    denda_bbnkb: Decimal
    denda_swdkllj: Decimal
    denda_admin_stnk: Decimal
    jumlah_pokok: Decimal
    jumlah_denda: Decimal
    jumlah_tagihan: Decimal
    components: tuple[TaxComponentResult, ...] = ()
    applied_reliefs: tuple[AppliedRelief, ...] = ()

    @property
    def jumlah_tagihan_payable(self) -> Decimal:
        if not self.components:
            return self.jumlah_tagihan
        return sum((component.payable for component in self.components), ZERO)


@dataclass(frozen=True)
class VehicleTaxAmounts:
    pkb_provincial: Decimal = ZERO
    bbnkb_provincial: Decimal = ZERO
    opsen_pkb: Decimal = ZERO
    opsen_bbnkb: Decimal = ZERO

    @property
    def pkb_total(self) -> Decimal:
        return self.pkb_provincial + self.opsen_pkb

    @property
    def bbnkb_total(self) -> Decimal:
        return self.bbnkb_provincial + self.opsen_bbnkb


class TaxReliefService:
    @staticmethod
    def apply(
        tax_result: TaxCalculationResult,
        programs: Sequence[TaxReliefProgram],
        calculation_date: date,
    ) -> TaxCalculationResult:
        components = {
            component.component_code: component
            for component in (
                TaxComponentResult(TaxComponentCode.PKB, tax_result.pokok_pkb, tax_result.denda_pkb),
                TaxComponentResult(TaxComponentCode.BBNKB, tax_result.pokok_bbnkb, tax_result.denda_bbnkb),
                TaxComponentResult(TaxComponentCode.SWDKLLJ, tax_result.pokok_swdkllj, tax_result.denda_swdkllj),
                TaxComponentResult(TaxComponentCode.STNK, tax_result.admin_stnk, tax_result.denda_admin_stnk),
                TaxComponentResult(TaxComponentCode.TNKB, tax_result.admin_tnkb, ZERO),
            )
        }
        active_programs = sorted(
            (
                program
                for program in programs
                if program.active
                and program.start_date <= calculation_date <= program.end_date
                and any(
                    rule.active
                    and (
                        rule.relief_type == ReliefType.WAIVE
                        or rule.relief_value > ZERO
                    )
                    and (
                        components[rule.component_code].principal > ZERO
                        if rule.charge_type == ChargeType.PRINCIPAL
                        else components[rule.component_code].penalty > ZERO
                    )
                    for rule in program.rules
                )
            ),
            key=lambda program: (program.priority, program.id),
        )
        selected_programs = []
        for program in active_programs:
            if selected_programs and not all(
                selected.allow_stacking for selected in selected_programs
            ):
                break
            if selected_programs and not program.allow_stacking:
                break
            selected_programs.append(program)

        applied_reliefs = []

        for program in selected_programs:
            for rule in sorted(program.rules, key=lambda item: (item.priority, item.id)):
                if not rule.active:
                    continue
                component = components[rule.component_code]
                original_amount = (
                    component.principal
                    if rule.charge_type == ChargeType.PRINCIPAL
                    else component.penalty
                )
                already_relieved = (
                    component.principal_relief
                    if rule.charge_type == ChargeType.PRINCIPAL
                    else component.penalty_relief
                )
                available_amount = max(ZERO, original_amount - already_relieved)
                if available_amount == ZERO:
                    continue

                if rule.relief_type == ReliefType.DISCOUNT_PERCENT:
                    calculated_relief = TaxCalculator._round_rupiah(
                        available_amount * rule.relief_value / Decimal("100")
                    )
                elif rule.relief_type == ReliefType.DISCOUNT_AMOUNT:
                    calculated_relief = TaxCalculator._round_rupiah(rule.relief_value)
                else:
                    calculated_relief = available_amount
                relief_amount = min(calculated_relief, available_amount)
                payable_amount = available_amount - relief_amount

                if rule.charge_type == ChargeType.PRINCIPAL:
                    components[rule.component_code] = TaxComponentResult(
                        component_code=component.component_code,
                        principal=component.principal,
                        penalty=component.penalty,
                        principal_relief=already_relieved + relief_amount,
                        penalty_relief=component.penalty_relief,
                    )
                else:
                    components[rule.component_code] = TaxComponentResult(
                        component_code=component.component_code,
                        principal=component.principal,
                        penalty=component.penalty,
                        principal_relief=component.principal_relief,
                        penalty_relief=already_relieved + relief_amount,
                    )
                applied_reliefs.append(
                    AppliedRelief(
                        program_id=program.id,
                        program_code=program.code,
                        program_name=program.name,
                        rule_id=rule.id,
                        component_code=rule.component_code,
                        charge_type=rule.charge_type,
                        relief_type=rule.relief_type,
                        relief_value=rule.relief_value,
                        original_amount=original_amount,
                        relief_amount=relief_amount,
                        payable_amount=payable_amount,
                    )
                )

        return replace(
            tax_result,
            components=tuple(components.values()),
            applied_reliefs=tuple(applied_reliefs),
        )


class TaxCalculator:
    @staticmethod
    def _decimal(value: object, default: Decimal = ZERO) -> Decimal:
        if value is None:
            return default
        try:
            return Decimal(str(value))
        except (InvalidOperation, TypeError, ValueError):
            return default

    @staticmethod
    def _round_rupiah(amount: Decimal) -> Decimal:
        return amount.quantize(ONE_RUPIAH)

    @staticmethod
    def get_overdue_period(
        stnk_due_date: date | None,
        skp_due_date: date | None,
        calculation_date: date,
    ) -> tuple[int, int]:
        due_dates = [value for value in (stnk_due_date, skp_due_date) if value is not None]
        due_date = min(due_dates, default=calculation_date)
        overdue_days = max(0, (calculation_date - due_date).days)
        if overdue_days == 0:
            return 0, 0

        overdue_months = (
            (calculation_date.year - due_date.year) * 12
            + calculation_date.month
            - due_date.month
        )
        if calculation_date.day > due_date.day:
            overdue_months += 1

        return overdue_days, max(1, overdue_months)

    @staticmethod
    def calculate_annual_pkb(
        njkb: Decimal,
        bobot: Decimal,
        ownership_number: int,
        pkb_rates: dict[int, Decimal] | None = None,
    ) -> Decimal:
        rates = pkb_rates or DEFAULT_PKB_RATES
        rate_index = min(max(ownership_number, 1), max(rates))
        return TaxCalculator._round_rupiah(njkb * bobot * rates[rate_index])

    @staticmethod
    def calculate_assessed_tax_penalty(
        principal: Decimal, monthly_rate: Decimal, period_start: date | None, calculation_date: date,
    ) -> Decimal:
        if period_start is None or calculation_date <= period_start:
            return ZERO
        days = (calculation_date - period_start).days
        months = 1 if days <= 30 else (
            (calculation_date.year - period_start.year) * 12 + calculation_date.month - period_start.month
        )
        return (principal * monthly_rate * min(months, 12) / HUNDRED).quantize(
            ONE_RUPIAH, rounding=ROUND_HALF_UP,
        )

    @staticmethod
    def calculate_plate_taxes(
        *, plate: "JnsPlat | None", njkb: Decimal, bobot: Decimal, ownership_number: int,
        period_start: date, period_end: date, pkb_enabled: bool, bbn1_enabled: bool,
        bbn2_enabled: bool, pkb_rates: Mapping[int, Decimal],
    ) -> VehicleTaxAmounts:
        if plate is None:
            return VehicleTaxAmounts()

        def rupiah(amount: Decimal) -> Decimal:
            return amount.quantize(ONE_RUPIAH, rounding=ROUND_HALF_UP)

        pkb_without_opsen = pkb_with_opsen = opsen_pkb = ZERO
        if pkb_enabled:
            pkb_base = njkb * bobot
            year_count = max(1, period_end.year - period_start.year)
            old_years = min(year_count, max(0, OPSEN_START_YEAR - period_start.year))
            opsen_years = year_count - old_years
            progressive_rate = None
            if ownership_number > 1 and plate.kdplat != "K" and pkb_rates:
                rate_index = min(ownership_number, max(pkb_rates))
                if rate_index > 1:
                    progressive_rate = pkb_rates.get(rate_index)
            old_rate = plate.numpkb / HUNDRED if progressive_rate is None else progressive_rate
            opsen_rate = plate.opsnumpkb / HUNDRED if progressive_rate is None else progressive_rate
            pkb_without_opsen = rupiah(pkb_base * old_rate * old_years)
            reduced_base = pkb_base * (1 - plate.minnumpkb / HUNDRED)
            pkb_with_opsen = rupiah(reduced_base * opsen_rate * opsen_years)
            opsen_pkb = rupiah(pkb_with_opsen * plate.opspkb / HUNDRED)

        bbnkb_provincial = opsen_bbnkb = ZERO
        if bbn1_enabled or bbn2_enabled:
            if period_start.year < OPSEN_START_YEAR:
                rate = plate.numbbn1 if bbn1_enabled else plate.numbbn2
                bbnkb_provincial = rupiah(njkb * rate / HUNDRED)
            else:
                reduction = plate.minnumbbn1 if bbn1_enabled else plate.minnumbbn2
                rate = plate.opsnumbbn1 if bbn1_enabled else plate.opsnumbbn2
                reduced_base = njkb * (1 - reduction / HUNDRED)
                bbnkb_provincial = rupiah(reduced_base * rate / HUNDRED)
                opsen_bbnkb = rupiah(bbnkb_provincial * plate.opsbbn / HUNDRED)

        return VehicleTaxAmounts(
            pkb_provincial=pkb_without_opsen + pkb_with_opsen,
            bbnkb_provincial=bbnkb_provincial,
            opsen_pkb=opsen_pkb,
            opsen_bbnkb=opsen_bbnkb,
        )

    @staticmethod
    def calculate_swdkllj(
        tariffs: dict[str, str | Decimal],
        year_count: Decimal,
        remaining_months: int,
    ) -> Decimal:
        full_years = year_count
        partial_tariff = ZERO
        if remaining_months > 0:
            full_years = max(ZERO, year_count - Decimal("1"))
            month_key = str(remaining_months).zfill(2)
            if full_years > ZERO and tariffs.get("12") is None:
                logger.warning("SWDKLLJ annual tariff '12' was not found")
            if tariffs.get(month_key) is None:
                logger.warning("SWDKLLJ tariff for %s months was not found", remaining_months)
            partial_tariff = TaxCalculator._decimal(tariffs.get(month_key))
        elif tariffs.get("12") is None:
            logger.warning("SWDKLLJ annual tariff '12' was not found")

        annual_tariff = TaxCalculator._decimal(tariffs.get("12"))
        return TaxCalculator._round_rupiah(annual_tariff * full_years + partial_tariff)

    @staticmethod
    def find_admin_tariff(tariffs: Mapping[str, TariffValue], name: str) -> TariffValue | None:
        target = name.casefold()
        for tariff_name, value in tariffs.items():
            if target in str(tariff_name).casefold():
                return value
        return None

    @staticmethod
    def _admin_tariff(tariffs: dict[str, str | Decimal], name: str) -> Decimal:
        value = TaxCalculator.find_admin_tariff(tariffs, name)
        if value is None:
            logger.warning("PNBP tariff '%s' was not found", name)
            return ZERO
        return TaxCalculator._decimal(value)

    @staticmethod
    def calculate_swdkllj_penalty(swdkllj: Decimal, overdue_days: int) -> Decimal:
        base_swdkllj = ZERO
        if swdkllj > 0:
            base_swdkllj = swdkllj - SWDKLLJ_TICKET
        if overdue_days <= 0 or swdkllj <= ZERO:
            return ZERO
        if overdue_days <= 90:
            rate = Decimal("0.25")
        elif overdue_days <= 180:
            rate = Decimal("0.50")
        elif overdue_days <= 270:
            rate = Decimal("0.75")
        else:
            rate = Decimal("1.00")
        return min(TaxCalculator._round_rupiah(base_swdkllj * rate), Decimal("100000"))

    @staticmethod
    def calculate(
        *,
        njkb: Decimal,
        bobot: Decimal,
        ownership_number: int,
        year_count: int,
        remaining_months: int,
        stnk_due_date: date | None,
        skp_due_date: date | None,
        calculation_date: date,
        swd_tariffs: dict[str, str | Decimal],
        pnbp_tariffs: dict[str, str | Decimal],
        pkb_enabled: bool,
        bbn1_enabled: bool,
        bbn2_enabled: bool,
        swd_enabled: bool,
        stnk_enabled: bool,
        tnkb_enabled: bool,
        relief_programs: Sequence[TaxReliefProgram] | None = None,
        pkb_rates: dict[int, Decimal] | None = None,
    ) -> TaxCalculationResult:
        year_multiplier = Decimal(str(year_count))
        overdue_days, overdue_months = TaxCalculator.get_overdue_period(
            stnk_due_date,
            skp_due_date,
            calculation_date,
        )
        penalty_months = min(overdue_months, 12)

        annual_pkb = TaxCalculator.calculate_annual_pkb(
            njkb, bobot, ownership_number, pkb_rates
        )
        pokok_pkb = (
            TaxCalculator._round_rupiah(annual_pkb * year_multiplier)
            if pkb_enabled
            else ZERO
        )
        denda_pkb = (
            TaxCalculator._round_rupiah(
                annual_pkb * Decimal("0.02") * penalty_months * year_multiplier
            )
            if pkb_enabled and penalty_months > 0
            else ZERO
        )

        bbn_rate = Decimal("0.125") if bbn1_enabled else Decimal("0")
        pokok_bbnkb = (
            TaxCalculator._round_rupiah(njkb * bbn_rate)
            if bbn1_enabled or bbn2_enabled
            else ZERO
        )
        denda_bbnkb = (
            TaxCalculator._round_rupiah(
                pokok_bbnkb * Decimal("0.02") * penalty_months
            )
            if (bbn1_enabled or bbn2_enabled) and penalty_months > 0
            else ZERO
        )

        pokok_swdkllj = (
            TaxCalculator.calculate_swdkllj(swd_tariffs, year_multiplier, remaining_months)
            if swd_enabled
            else ZERO
        )
        denda_swdkllj = (
            TaxCalculator.calculate_swdkllj_penalty(pokok_swdkllj, overdue_days)
            if swd_enabled
            else ZERO
        )

        admin_stnk = TaxCalculator._admin_tariff(pnbp_tariffs, STNK_TARIFF_NAME) if stnk_enabled else ZERO
        admin_tnkb = TaxCalculator._admin_tariff(pnbp_tariffs, TNKB_TARIFF_NAME) if tnkb_enabled else ZERO
        denda_admin_stnk = ZERO

        jumlah_pokok = pokok_pkb + pokok_bbnkb + pokok_swdkllj + admin_stnk + admin_tnkb
        jumlah_denda = denda_pkb + denda_bbnkb + denda_swdkllj + denda_admin_stnk

        result = TaxCalculationResult(
            pokok_pkb=pokok_pkb,
            pokok_bbnkb=pokok_bbnkb,
            pokok_swdkllj=pokok_swdkllj,
            admin_stnk=admin_stnk,
            admin_tnkb=admin_tnkb,
            denda_pkb=denda_pkb,
            denda_bbnkb=denda_bbnkb,
            denda_swdkllj=denda_swdkllj,
            denda_admin_stnk=denda_admin_stnk,
            jumlah_pokok=jumlah_pokok,
            jumlah_denda=jumlah_denda,
            jumlah_tagihan=jumlah_pokok + jumlah_denda,
        )
        if relief_programs is None:
            return result
        return TaxReliefService.apply(result, relief_programs, calculation_date)

