# Vehicle Tax Calculation Formula — Maluku Utara

> **Status:** Draft specification based on the Excel working notes `hitung pajak.xlsb`.
>
> **Purpose:** Convert the spreadsheet scribbles into a deterministic, implementation-ready formula specification for a vehicle-tax calculation service.
>
> **Important:** The values below are the formulas/assumptions observed in the spreadsheet. Legal validation against the applicable Maluku Utara regulations is still required before treating them as the final production rules.

---

## 1. Scope

The calculation is split into these components:

1. PKB
2. Opsen PKB
3. BBNKB
4. SWDKLLJ
5. Administration STNK
6. Administration TNKB
7. Denda PKB
8. Denda BBNKB
9. Denda SWDKLLJ
10. Denda administration, if applicable

The calculation is affected by:

- vehicle type/category;
- NJKB;
- vehicle weight/bobot;
- PKB tariff;
- BBNKB tariff;
- vehicle ownership sequence;
- STNK due date;
- calculation date;
- number of overdue months/years;
- transaction/flow type;
- whether the vehicle is subject to Opsen.

---

# 2. Input Model

Suggested normalized input:

```text
VehicleTaxInput
├── flow_id
├── flow_name
├── vehicle_type
├── vehicle_category
├── njkb
├── bobot
├── ownership_sequence
├── stnk_due_date
├── calculation_date
├── registration_date
├── taxable_year
├── pkb_rate
├── bbnkb_rate
├── opsen_rate
├── swdkllj_rate
└── applicable_ruleset
```

Recommended derived values:

```text
tax_base
pkb
opsen_pkb
bbnkb
swdkllj
admin_stnk
admin_tnkb
overdue_days
overdue_months
overdue_years
pkb_penalty
bbnkb_penalty
swdkllj_penalty
admin_penalty
total
```

---

# 3. Basic Constants From Spreadsheet

## 3.1 BBNKB

The spreadsheet uses:

```text
BBNKB rate = 12.5%
```

or:

```text
bbnkb_rate = 0.125
```

Formula:

```text
BBNKB = NJKB × BBNKB_RATE
```

Example:

```text
NJKB = 42,500,000
BBNKB = 42,500,000 × 12.5%
      = 5,312,500
```

---

## 3.2 PKB

The spreadsheet contains the following rate table:

| Ownership sequence | PKB rate |
|---:|---:|
| 1 | 1.5% |
| 2 | 2.0% |
| 3 | 2.5% |
| 4 | 3.0% |
| 5 | 3.5% |

Equivalent:

```text
1 → 0.015
2 → 0.020
3 → 0.025
4 → 0.030
5 → 0.035
```

The spreadsheet conclusion states that PKB is calculated using:

```text
NJKB × Bobot × PKB tariff
```

Therefore:

```text
PKB = NJKB × Bobot × PKB_RATE
```

Example:

```text
NJKB   = 42,500,000
Bobot  = 1.05
Tariff = 1.5%

PKB = 42,500,000 × 1.05 × 1.5%
    = 669,375
```

---

# 4. Tax Base

Define:

```text
TaxBase = NJKB × Bobot
```

This is useful because both PKB and some other calculations can use the same normalized base.

Example:

```text
NJKB = 10,200,000
Bobot = 1

TaxBase = 10,200,000
```

Then:

```text
PKB = TaxBase × PKB_RATE
```

For first ownership:

```text
PKB = 10,200,000 × 1.5%
    = 153,000
```

---

# 5. Opsen PKB

The spreadsheet contains:

```text
opsen = 0.66
```

This appears to represent a 66% Opsen rate.

Formula:

```text
Opsen PKB = PKB × OPSEN_RATE
```

where:

```text
OPSEN_RATE = 0.66
```

Example:

```text
PKB = 669,375

Opsen PKB = 669,375 × 66%
          = 441,787.50
```

## Important implementation rule

The spreadsheet notes:

```text
opsen ada di kendaraan diatas 2025
```

and later:

```text
20-21 → Perda 2017
21-22 → Perda 2017
22-23 → Perda 2017
23-24 → Perda 2017
24-25 → Perda 2024
25-26 → Opsen
```

This should **not** be hard-coded directly into the formula.

Instead, define a ruleset by effective date/year:

```text
TaxRuleSet
├── effective_from
├── effective_to
├── pkb_rate_table
├── bbnkb_rate
├── opsen_rate
└── other_rates
```

Then:

```text
if transaction/tax year is subject to Opsen:
    opsen_pkb = pkb × opsen_rate
else:
    opsen_pkb = 0
```

---

# 6. SWDKLLJ

The spreadsheet uses:

### Motorcycle

```text
SWDKLLJ = Rp32,000
```

### Car

The spreadsheet contains both:

```text
Rp140,000
```

and older/reference data showing:

```text
Rp143,000
```

Therefore this should be configurable rather than hard-coded.

Suggested configuration:

```text
SWDKLLJ_RATE
├── MOTOR = 32,000
└── MOBIL = 140,000
```

If the official/reference system still returns Rp143,000 for a specific case, the value must come from the applicable rule/reference data.

---

# 7. Administration Fees

Spreadsheet values:

| Vehicle | ADM STNK | ADM TNKB |
|---|---:|---:|
| Motorcycle | Rp100,000 | Rp60,000 |
| Car | Rp200,000 | Rp100,000 |

Formula:

```text
ADM_STNK = configured tariff for vehicle type
ADM_TNKB = configured tariff for vehicle type
```

These are transaction-dependent.

For example, ordinary annual registration may not require the same administrative components as a 5-year registration.

Therefore the flow definition should determine whether each component is included.

---

# 8. Flow / Transaction Rules

The spreadsheet defines these flows:

| Flow ID | Flow |
|---:|---|
| 11 | Kendaraan Baru |
| 21 | Daftar Ulang |
| 22 | Daftar Ulang 5 Tahun |
| 23 | Daftar Ulang STNK Hilang |
| 31 | Mutasi Masuk |
| 32 | Mutasi Keluar |
| 41 | Daftar Ulang Balik Nama |
| 42 | Hibah Waris |
| 43 | Eks Taksi |
| 44 | Mutasi Masuk Balik Nama |
| 51 | Ubah Bentuk |
| 52 | Ganti Mesin |
| 53 | Ubah Warna TNK |
| 61 | Eks CC/CD |
| 62 | Eks Pemerintah |
| 63 | Eks TNI/Polri |

The spreadsheet also maps each flow to calculation components.

A clean implementation should represent this as configuration instead of scattered `if/else` statements.

Example:

```json
{
  "flow_id": 11,
  "name": "Kendaraan Baru",
  "components": {
    "pkb": true,
    "bbnkb": true,
    "swdkllj": true,
    "adm_stnk": true,
    "adm_tnkb": true,
    "denda_pkb": true,
    "denda_bbnkb": true,
    "denda_swdkllj": false
  }
}
```

The exact booleans must follow the flow matrix from the spreadsheet.

---

# 9. Overdue Period

The spreadsheet uses:

```text
tgl stnk
tgl sekarang
hari
bulan
tahun
```

Recommended calculation:

```text
overdue_days = calculation_date - stnk_due_date
```

Then:

```text
overdue_days <= 0
    → no overdue penalty
```

Otherwise calculate the overdue period.

Do **not** assume that:

```text
days / 30
```

is always equivalent to the legal definition of an overdue month.

The spreadsheet examples indicate month-based penalty calculations and should be aligned with the actual system/regulation definition.

---

# 10. Denda PKB

The spreadsheet explicitly records:

```text
denda pkb per tahun = 24%
```

and the implementation note:

```text
for tahun in tahun_tunggakan:
    bulan = min(bulan_keterlambatan(tahun), 12)
    denda += pkb_tahun × 0.02 × bulan
```

Therefore the intended formula is:

```text
PKB_PENALTY_YEAR
    = PKB_YEAR × 2% × overdue_months
```

with:

```text
overdue_months <= 12
```

per tax year.

Equivalent annual maximum:

```text
12 × 2%
= 24%
```

Therefore:

```text
Denda PKB
= Σ(PKB_tahun × 0.02 × min(bulan_keterlambatan, 12))
```

for each unpaid tax year.

---

## 10.1 Example

If:

```text
PKB = 153,000
Overdue = 8 months
```

then:

```text
Denda PKB
= 153,000 × 2% × 8
= 24,480
```

If overdue for 18 months, the calculation must be split by tax year rather than simply doing:

```text
153,000 × 2% × 18
```

The spreadsheet specifically notes that the maximum months for one year is 12.

---

# 11. Denda BBNKB

The spreadsheet uses:

```text
BBNKB terutang × 2% × jumlah bulan keterlambatan
```

Therefore:

```text
Denda BBNKB
= BBNKB × 2% × overdue_months
```

The spreadsheet conclusion states:

```text
denda bbnkb sudah sesuai
(hanya bisa 1 thn = 12 bulan)
```

Therefore cap the number of months at 12:

```text
penalty_months = min(overdue_months, 12)
```

Formula:

```text
Denda BBNKB
= BBNKB × 0.02 × min(overdue_months, 12)
```

Example:

```text
BBNKB = 1,275,000
Penalty rate = 2%
Penalty months = 12

Denda BBNKB
= 1,275,000 × 2% × 12
= 306,000
```

---

# 12. Denda SWDKLLJ

The spreadsheet uses a tiered percentage table:

| Keterlambatan | Penalty percentage |
|---|---:|
| 0 | 0% |
| 1–90 days | 25% |
| 91–180 days | 50% |
| 181–270 days | 75% |
| 271+ days | 100% |

Formula:

```text
penalty_rate = lookup(overdue_days)
```

Then:

```text
Denda SWDKLLJ
= min(SWDKLLJ × penalty_rate, 100,000)
```

The spreadsheet explicitly records:

```text
swdkllj × denda persen with max 100rb
```

Example for motorcycle:

```text
SWDKLLJ = 32,000
Penalty rate = 100%

Denda = min(32,000 × 100%, 100,000)
      = 32,000
```

Example for a vehicle with a larger SWDKLLJ base:

```text
SWDKLLJ = 143,000
Penalty rate = 100%

Denda = min(143,000, 100,000)
      = 100,000
```

---

# 13. Denda Administrasi

The spreadsheet has columns for:

```text
DENDA ADM STNK
DENDA ADM TNKB
```

but the working notes do not establish a reliable independent formula for these penalties.

Therefore:

```text
Do not derive an administrative penalty formula
from the PKB/BBNKB penalty formulas.
```

Instead:

```text
admin_penalty = rule-based/configurable
```

If the official source confirms that administrative fees have no late penalty:

```text
denda_adm_stnk = 0
denda_adm_tnkb = 0
```

This must be confirmed before production implementation.

---

# 14. Total Tax

For a flow that includes all applicable components:

```text
TOTAL
= PKB
+ Opsen PKB
+ BBNKB
+ SWDKLLJ
+ ADM STNK
+ ADM TNKB
+ Denda PKB
+ Denda BBNKB
+ Denda SWDKLLJ
+ Denda ADM STNK
+ Denda ADM TNKB
```

However, **do not automatically include every component**.

Use the flow configuration:

```text
TOTAL
= Σ(applicable components for flow)
```

---

# 15. Recommended Calculation Pipeline

Use this order:

```text
1. Load vehicle data
        ↓
2. Determine flow
        ↓
3. Determine applicable tax ruleset
        ↓
4. Determine NJKB
        ↓
5. Determine Bobot
        ↓
6. Calculate TaxBase
        ↓
7. Determine PKB tariff
        ↓
8. Calculate PKB
        ↓
9. Calculate Opsen if applicable
        ↓
10. Calculate BBNKB if applicable
        ↓
11. Calculate SWDKLLJ
        ↓
12. Calculate administration fees
        ↓
13. Calculate overdue period
        ↓
14. Calculate Denda PKB
        ↓
15. Calculate Denda BBNKB
        ↓
16. Calculate Denda SWDKLLJ
        ↓
17. Calculate administrative penalties
        ↓
18. Apply flow/component rules
        ↓
19. Round according to official/reference system
        ↓
20. Return calculation breakdown
```

---

# 16. Recommended Pseudocode

```python
def calculate_vehicle_tax(vehicle, calculation_date, flow, rules):
    tax_base = vehicle.njkb * vehicle.bobot

    pkb_rate = rules.get_pkb_rate(
        ownership_sequence=vehicle.ownership_sequence
    )

    pkb = tax_base * pkb_rate

    if rules.opsen_applicable(vehicle, calculation_date):
        opsen_pkb = pkb * rules.opsen_rate
    else:
        opsen_pkb = 0

    if flow.includes("bbnkb"):
        bbnkb = vehicle.njkb * rules.bbnkb_rate
    else:
        bbnkb = 0

    swdkllj = rules.get_swdkllj(vehicle.vehicle_type)

    admin_stnk = rules.get_admin_stnk(
        vehicle.vehicle_type,
        flow
    )

    admin_tnkb = rules.get_admin_tnkb(
        vehicle.vehicle_type,
        flow
    )

    overdue_days = max(
        0,
        (calculation_date - vehicle.stnk_due_date).days
    )

    overdue_months = calculate_overdue_months(
        vehicle.stnk_due_date,
        calculation_date
    )

    denda_pkb = calculate_pkb_penalty(
        vehicle,
        overdue_months,
        rules
    )

    denda_bbnkb = calculate_bbnkb_penalty(
        bbnkb,
        overdue_months,
        rules
    )

    denda_swdkllj = calculate_swdkllj_penalty(
        swdkllj,
        overdue_days,
        rules
    )

    denda_admin_stnk = calculate_admin_penalty(
        admin_stnk,
        overdue_days,
        "stnk",
        rules
    )

    denda_admin_tnkb = calculate_admin_penalty(
        admin_tnkb,
        overdue_days,
        "tnkb",
        rules
    )

    components = {
        "pkb": pkb,
        "opsen_pkb": opsen_pkb,
        "bbnkb": bbnkb,
        "swdkllj": swdkllj,
        "admin_stnk": admin_stnk,
        "admin_tnkb": admin_tnkb,
        "denda_pkb": denda_pkb,
        "denda_bbnkb": denda_bbnkb,
        "denda_swdkllj": denda_swdkllj,
        "denda_admin_stnk": denda_admin_stnk,
        "denda_admin_tnkb": denda_admin_tnkb,
    }

    applicable = flow.filter_components(components)

    total = sum(applicable.values())

    return {
        "components": applicable,
        "total": total,
    }
```

---

# 17. Suggested Penalty Functions

## 17.1 PKB

```python
def calculate_pkb_penalty(tax_years, rules):
    total = 0

    for year in tax_years:
        months = min(
            months_overdue_for_year(year),
            12
        )

        total += (
            year.pkb
            * rules.pkb_penalty_monthly_rate
            * months
        )

    return total
```

Configuration:

```text
pkb_penalty_monthly_rate = 0.02
```

---

## 17.2 BBNKB

```python
def calculate_bbnkb_penalty(
    bbnkb,
    overdue_months,
    rules
):
    months = min(overdue_months, 12)

    return (
        bbnkb
        * rules.bbnkb_penalty_monthly_rate
        * months
    )
```

Configuration:

```text
bbnkb_penalty_monthly_rate = 0.02
```

---

## 17.3 SWDKLLJ

```python
def calculate_swdkllj_penalty(
    swdkllj,
    overdue_days,
    rules
):
    rate = rules.get_swdkllj_penalty_rate(
        overdue_days
    )

    return min(
        swdkllj * rate,
        rules.swdkllj_penalty_max
    )
```

Configuration:

```text
0 days       → 0%
1–90 days    → 25%
91–180 days  → 50%
181–270 days → 75%
271+ days    → 100%

maximum = Rp100,000
```

---

# 18. Rounding

The spreadsheet contains examples where calculated values differ slightly from reference values:

```text
reference PKB vs calculated PKB
reference BBNKB vs calculated BBNKB
```

For example, one test shows:

```text
Calculated PKB = 153,000
Reference PKB  = 152,997
Difference     = -3
```

This indicates that **rounding alone may not explain every discrepancy**.

Possible causes include:

- different NJKB source;
- different effective tariff;
- different bobot;
- historical tariff/ruleset;
- intermediate rounding;
- historical database value;
- different legal formula.

Therefore the implementation should keep:

```text
raw_calculated_value
rounded_value
reference_value
difference
```

during validation/testing.

Do not silently modify the formula to force the result to match a reference value.

---

# 19. Historical Rules

The spreadsheet suggests this historical model:

| Tax period | Working assumption |
|---|---|
| 2020–2021 | Perda 2017 |
| 2021–2022 | Perda 2017 |
| 2022–2023 | Perda 2017 |
| 2023–2024 | Perda 2017 |
| 2024–2025 | Perda 2024 |
| 2025–2026 | Opsen |

This is an **implementation hypothesis from the spreadsheet**, not a legal conclusion.

Recommended database design:

```text
tax_rules
-----------
id
effective_from
effective_to
rule_name
pkb_rate
bbnkb_rate
opsen_rate
pkb_penalty_rate
bbnkb_penalty_rate
swdkllj_penalty_max
created_at
updated_at
```

This allows historical tax calculations without rewriting application code.

---

# 20. Flow Matrix

The spreadsheet's flow matrix should be represented as configuration.

Conceptually:

```text
flow_components
----------------
flow_id
component_code
is_applicable
```

Example:

```text
11 | PKB          | true
11 | BBNKB        | true
11 | SWDKLLJ      | true
11 | ADM_STNK     | true
11 | ADM_TNKB     | true
11 | DENDA_PKB    | true
11 | DENDA_BBNKB  | true
```

This makes the calculator extensible when a new flow is added.

---

# 21. Calculation Result

Recommended API response:

```json
{
  "flow_id": 22,
  "flow_name": "Daftar Ulang 5 Tahun",

  "tax_base": 10200000,

  "components": {
    "pkb": 153000,
    "opsen_pkb": 0,
    "bbnkb": 0,
    "swdkllj": 32000,
    "admin_stnk": 100000,
    "admin_tnkb": 60000,
    "denda_pkb": 152997,
    "denda_bbnkb": 0,
    "denda_swdkllj": 32000,
    "denda_admin_stnk": 0,
    "denda_admin_tnkb": 0
  },

  "total": 379997
}
```

> The numbers in this response are illustrative of the structure. Production output must be generated from the actual vehicle dates, applicable ruleset, and flow.

---

# 22. Validation Strategy

Every formula should be tested against three values:

```text
calculated
reference
difference
```

Example:

| Component | Calculated | Reference | Difference |
|---|---:|---:|---:|
| PKB | 153,000 | 152,997 | -3 |
| BBNKB | 1,275,000 | 1,275,000 | 0 |
| SWDKLLJ | 175,000 | 175,000 | 0 |
| Denda PKB | 183,600 | 183,600 | 0 |

A useful validation report should flag:

```text
difference == 0       → PASS
difference != 0       → INVESTIGATE
```

Do not introduce arbitrary offsets such as:

```text
PKB - 3
```

unless the official source/rule explains the difference.

---

# 23. Known Open Questions

These items should be resolved before production:

### A. PKB historical rates

Confirm whether the ownership-based table:

```text
1.5%, 2.0%, 2.5%, 3.0%, 3.5%
```

is valid for every historical year or changes by Perda/ruleset.

### B. BBNKB 12.5%

Confirm whether:

```text
BBNKB = NJKB × 12.5%
```

is the correct rate for every applicable transaction and period.

### C. BBNKB applicability

Confirm exactly which flows charge BBNKB.

In particular:

```text
Kendaraan Baru
Balik Nama
Mutasi Masuk Balik Nama
Hibah Waris
Eks Pemerintah
Eks TNI/Polri
```

should each be validated against the official rule.

### D. Opsen effective date

Confirm exactly which tax periods are subject to Opsen and whether Opsen is calculated on PKB, when it starts, and how historical arrears are handled.

### E. Overdue month calculation

Define precisely how a partial month is treated.

### F. PKB multi-year arrears

Confirm whether each year's PKB is calculated using that year's:

```text
NJKB
Bobot
Tariff
```

rather than today's values.

### G. Administrative penalties

Confirm whether:

```text
Denda ADM STNK
Denda ADM TNKB
```

exist and how they are calculated.

### H. Rounding

Determine rounding at:

```text
tax base
PKB
BBNKB
Opsen
penalties
final total
```

and whether rounding occurs at every intermediate step.

---

# 24. Recommended Architecture

For the backend, separate the calculator into four layers:

```text
┌──────────────────────────────┐
│        Tax Calculation API   │
└──────────────┬───────────────┘
               │
┌──────────────▼───────────────┐
│       Calculation Engine     │
│                              │
│ PKB                         │
│ BBNKB                       │
│ Opsen                       │
│ SWDKLLJ                     │
│ Penalties                   │
└──────────────┬───────────────┘
               │
┌──────────────▼───────────────┐
│        Rules Engine          │
│                              │
│ Tariffs                     │
│ Effective dates             │
│ Flow matrix                 │
│ Vehicle categories          │
│ Penalty tiers               │
└──────────────┬───────────────┘
               │
┌──────────────▼───────────────┐
│      Reference Data          │
│                              │
│ NJKB                         │
│ Bobot                        │
│ Vehicle master               │
│ Historical tax rules         │
└──────────────────────────────┘
```

The main principle is:

> **Formula code should calculate. Configuration/data should determine which formula and tariff apply.**

This is especially important because the spreadsheet contains multiple historical rulesets and transaction flows.

---

# 25. Minimal Formula Summary

For quick reference:

```text
TaxBase
= NJKB × Bobot
```

```text
PKB
= NJKB × Bobot × PKB_RATE
```

```text
Opsen PKB
= PKB × OPSEN_RATE
```

```text
BBNKB
= NJKB × BBNKB_RATE
```

```text
Denda PKB
= Σ(
    PKB_tahun
    × 2%
    × min(bulan_keterlambatan_tahun, 12)
  )
```

```text
Denda BBNKB
= BBNKB
  × 2%
  × min(bulan_keterlambatan, 12)
```

```text
Denda SWDKLLJ
= min(
    SWDKLLJ × penalty_rate(overdue_days),
    Rp100,000
  )
```

```text
Total
= Σ(applicable tax components)
```

---

# 26. Source / Traceability

This document was derived from the user's Excel working notes:

```text
hitung pajak.xlsb
├── MsFlow_202609031738_after
└── Sheet1
```

Important spreadsheet conclusions incorporated:

```text
- PKB = NJKB × Bobot × tariff PKB
- BBNKB = NJKB × tariff BBNKB
- SWDKLLJ values depend on vehicle type
- Denda PKB = PKB × 2% × months, capped at 12 months per year
- Denda BBNKB = BBNKB × 2% × months, capped at 12 months
- Denda SWDKLLJ uses overdue-day percentage tiers with Rp100,000 maximum
- Administrative fees are vehicle-type/flow dependent
- Historical Perda/ruleset changes need to be modeled
- Opsen appears in the later tax period according to the spreadsheet notes
```

---

# 27. Final Implementation Principle

The production implementation should **not** be a single giant formula.

Use:

```text
Input
  ↓
Determine Flow
  ↓
Determine Historical Ruleset
  ↓
Determine Applicable Components
  ↓
Calculate Base Tax
  ↓
Calculate Penalties
  ↓
Apply Rounding
  ↓
Return Detailed Breakdown
```

Every returned amount should be explainable:

```text
component
formula
input values
rate
period
result
reference value
difference
```

This makes the calculator auditable and makes it possible to reconcile the backend result against the existing tax system/reference data.
