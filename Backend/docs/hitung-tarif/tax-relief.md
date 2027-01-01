# AI GUIDE — IMPLEMENT TAX RELIEF / PROMO ENGINE

## Status Implementasi Saat Ini

Implementasi pada backend saat ini menggunakan:

- Tabel `promo_pajak` dan `promo_pajak_rule`.
- CRUD program/rule di `/api/v1/tax-relief`.
- Pilihan opsional `tax_relief_program_id` pada request hitung tarif dan cetak.
- Kalkulasi normal tetap berjalan jika `tax_relief_program_id` tidak dikirim.
- Program yang dipilih harus aktif dan tanggal kalkulasi harus berada di antara `start_date` dan `end_date` (inklusif); jika tidak, API mengembalikan HTTP 422.
- Response mempertahankan nominal original (`jumlah_tagihan`) dan menambahkan `jumlah_tagihan_payable`, `components`, serta `applied_reliefs`.
- Penghapusan program/rule adalah soft-delete melalui `active = false`.

Eligibility wilayah/kendaraan belum tersedia. Request saat ini memilih satu program, sehingga stacking antarprogram belum dapat dipilih lewat API. `allow_stacking` sudah tersimpan dan dipakai oleh service ketika beberapa program diberikan, tetapi jalur hitung tarif hanya memberikan program yang dipilih user.

## 1. Tujuan

`TaxReliefService` diterapkan setelah kalkulasi pajak normal pada modul hitung tarif.

Sistem saat ini sudah memiliki satu service class yang menghitung komponen:

- PKB
- BBNKB
- SWDKLLJ
- STNK
- TNKB
- denda masing-masing komponen jika berlaku

Tambahkan kemampuan untuk menjalankan **promo, pemutihan, diskon, atau pembebasan** yang seluruh aturannya dapat dikonfigurasi oleh pengguna dan disimpan di database.

### Prinsip utama

Jangan mengubah rumus kalkulasi pajak normal.

Alur harus:

```text
Vehicle/Input
    ↓
Normal Tax Calculation
    ↓
Tax Calculation Result
    ↓
TaxReliefService
    ↓
Final Tax Result
```

`TaxReliefService` bertugas mengubah hasil kalkulasi berdasarkan rule yang aktif.

---

# 2. Requirement Utama

Sistem harus mendukung:

### Program

Contoh:

- PEMUTIHAN 2026
- PROMO HUT DAERAH
- DISKON DENDA PKB
- BEBAS DENDA SWDKLLJ

Program pada tabel `promo_pajak` memiliki:

- code
- name
- description
- start_date
- end_date
- active
- priority
- allow_stacking
- created_at
- created_by
- updated_at
- updated_by

### Rule

Satu program memiliki satu atau lebih rule.

Rule pada tabel `promo_pajak_rule` dapat menentukan:

- komponen pajak
- tipe nominal yang terkena relief
- tipe relief
- nilai relief
- status aktif; kondisi eligibility kendaraan/wilayah belum tersedia
- urutan penerapan

---

# 3. Tax Components

Gunakan kode komponen yang terstandarisasi.

```python
class TaxComponentCode:
    PKB = "PKB"
    BBNKB = "BBNKB"
    SWDKLLJ = "SWDKLLJ"
    STNK = "STNK"
    TNKB = "TNKB"
```

Untuk jenis charge:

```python
class ChargeType:
    PRINCIPAL = "PRINCIPAL"
    PENALTY = "PENALTY"
```

Contoh kombinasi rule:

```text
PKB + PRINCIPAL
PKB + PENALTY
BBNKB + PRINCIPAL
BBNKB + PENALTY
SWDKLLJ + PRINCIPAL
SWDKLLJ + PENALTY
STNK + PRINCIPAL
TNKB + PRINCIPAL
```

Jangan hard-code kombinasi tersebut di banyak tempat.

---

# 4. Relief Types

Minimal support:

```python
class ReliefType:
    DISCOUNT_PERCENT = "DISCOUNT_PERCENT"
    DISCOUNT_AMOUNT = "DISCOUNT_AMOUNT"
    WAIVE = "WAIVE"
```

Semantik:

### DISCOUNT_PERCENT

```text
original = 100000
value = 50

relief = 50000
payable = 50000
```

### DISCOUNT_AMOUNT

```text
original = 100000
value = 25000

relief = 25000
payable = 75000
```

### WAIVE

```text
original = 100000

relief = 100000
payable = 0
```

`WAIVE` harus selalu membatasi relief maksimal sebesar amount yang tersedia.

Jangan sampai payable menjadi negatif.

---

# 5. Database Design

Buat minimal dua tabel.

## `promo_pajak`

Contoh:

```text
id (integer, auto increment)
code
name
description
start_date
end_date
active
priority
allow_stacking
created_at
created_by
updated_at
updated_by
```

Constraint:

```text
code UNIQUE
```

`code` bersifat unik. `priority` bernilai lebih kecil berarti prioritas lebih tinggi. `updated_at` diperbarui oleh ORM saat row diubah.

---

## `promo_pajak_rule`

Contoh:

```text
id
program_id (FK ke promo_pajak.id)
component_code
charge_type
relief_type
relief_value
priority
active
created_at
created_by
updated_at
updated_by
```

Foreign key:

```text
program_id → promo_pajak.id, ON DELETE RESTRICT
```

Index:

```text
(program_id, active)
(component_code, charge_type)
```

Validasi:

```text
relief_value >= 0
```

Untuk percentage:

```text
0 <= relief_value <= 100
```

### DDL PostgreSQL

DDL berikut sesuai dengan model SQLAlchemy yang dipakai aplikasi. `Base.metadata.create_all()` membuat kedua tabel baru saat aplikasi startup; belum ada file migration terpisah.

```sql
CREATE TABLE IF NOT EXISTS promo_pajak (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    priority INTEGER NOT NULL DEFAULT 100,
    allow_stacking BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(50),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(50),
    CONSTRAINT uq_promo_pajak_code UNIQUE (code)
);

CREATE TABLE IF NOT EXISTS promo_pajak_rule (
    id SERIAL PRIMARY KEY,
    program_id INTEGER NOT NULL,
    component_code VARCHAR(20) NOT NULL,
    charge_type VARCHAR(20) NOT NULL,
    relief_type VARCHAR(32) NOT NULL,
    relief_value NUMERIC(18, 2) NOT NULL,
    priority INTEGER NOT NULL DEFAULT 100,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(50),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by VARCHAR(50),
    CONSTRAINT ck_promo_pajak_rule_component
        CHECK (component_code IN ('PKB', 'BBNKB', 'SWDKLLJ', 'STNK', 'TNKB')),
    CONSTRAINT ck_promo_pajak_rule_charge_type
        CHECK (charge_type IN ('PRINCIPAL', 'PENALTY')),
    CONSTRAINT ck_promo_pajak_rule_relief_type
        CHECK (relief_type IN ('DISCOUNT_PERCENT', 'DISCOUNT_AMOUNT', 'WAIVE')),
    CONSTRAINT ck_promo_pajak_rule_value_nonnegative CHECK (relief_value >= 0),
    CONSTRAINT ck_promo_pajak_rule_percent_max
        CHECK (relief_type <> 'DISCOUNT_PERCENT' OR relief_value <= 100),
    CONSTRAINT fk_promo_pajak_rule_program
        FOREIGN KEY (program_id) REFERENCES promo_pajak(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS ix_promo_pajak_rule_program_active
    ON promo_pajak_rule (program_id, active);
CREATE INDEX IF NOT EXISTS ix_promo_pajak_rule_component_charge
    ON promo_pajak_rule (component_code, charge_type);
```

Rentang tanggal program divalidasi oleh API/use case saat create/update dan dicek kembali ketika program dipilih untuk kalkulasi.

## Master Tarif Progresif PKB

Tarif progresif PKB disimpan pada tabel `masterprogresif`, dengan satu set tarif untuk masing-masing tipe progresif `R2` dan `R4`. Kolom `kendke` adalah urutan kepemilikan kendaraan; gabungan `type_progresif` dan `kendke` menjadi primary key. `tarif` adalah tarif dalam bentuk pecahan desimal, bukan persen. Tipe dipilih dari jumlah roda master kendaraan (`2` menjadi `R2`, `4` menjadi `R4`). Kalkulasi hitung tarif, pendataan, dan penetapan membaca tarif dari tabel ini. Jika tarif untuk tipe kendaraan belum tersedia, kalkulator mempertahankan tarif default aplikasi.

```sql
CREATE TABLE IF NOT EXISTS masterprogresif (
    type_progresif VARCHAR(2) NOT NULL,
    kendke INTEGER NOT NULL,
    tarif NUMERIC(7, 6) NOT NULL,
    CONSTRAINT pk_masterprogresif PRIMARY KEY (type_progresif, kendke),
    CONSTRAINT ck_masterprogresif_type CHECK (type_progresif IN ('R2', 'R4')),
    CONSTRAINT ck_masterprogresif_kendke_positive CHECK (kendke > 0),
    CONSTRAINT ck_masterprogresif_tarif_nonnegative CHECK (tarif >= 0)
);

INSERT INTO masterprogresif (type_progresif, kendke, tarif) VALUES
    ('R2', 1, 0.015),
    ('R2', 2, 0.025),
    ('R2', 3, 0.03125),
    ('R2', 4, 0.0375),
    ('R2', 5, 0.04375),
    ('R4', 1, 0.015),
    ('R4', 2, 0.025),
    ('R4', 3, 0.03125),
    ('R4', 4, 0.0375),
    ('R4', 5, 0.04375)
ON CONFLICT (type_progresif, kendke) DO UPDATE SET tarif = EXCLUDED.tarif;
```

---

# 6. Eligibility / Condition

Jangan langsung hard-code kondisi promo ke `TaxReliefService`.

Program kemungkinan akan berkembang menjadi rule seperti:

```text
hanya kendaraan roda 2
hanya kendaraan roda 4
hanya kendaraan dengan tunggakan
hanya wilayah tertentu
hanya kepemilikan pertama
hanya kendaraan tertentu
hanya periode tertentu
```

Buat layer eligibility.

Contoh:

```python
class TaxReliefContext:
    calculation_date
    region_code
    vehicle
```

Kemudian:

```python
class TaxReliefEligibilityService:
    def is_eligible(self, program, context) -> bool:
        ...
```

Untuk fase saat ini, eligibility yang dijalankan hanya `active = true` dan tanggal kalkulasi dalam rentang program. Tabel belum menyimpan kondisi kendaraan atau wilayah, sehingga contoh kondisi di atas adalah pengembangan berikutnya, bukan behavior yang sudah tersedia.

Jangan membuat arbitrary Python expression evaluator dari database.

**Security requirement:**

Jangan pernah melakukan:

```python
eval(condition)
```

atau mengeksekusi Python code yang berasal dari database/user.

---

# 7. TaxCalculationResult

Hasil kalkulasi normal harus dipisahkan dari hasil final.

Gunakan struktur seperti:

```python
@dataclass
class TaxComponentResult:
    component_code: str
    principal: Decimal
    penalty: Decimal

    principal_relief: Decimal = Decimal("0")
    penalty_relief: Decimal = Decimal("0")

    @property
    def principal_payable(self) -> Decimal:
        return max(
            Decimal("0"),
            self.principal - self.principal_relief
        )

    @property
    def penalty_payable(self) -> Decimal:
        return max(
            Decimal("0"),
            self.penalty - self.penalty_relief
        )

    @property
    def payable(self) -> Decimal:
        return (
            self.principal_payable
            + self.penalty_payable
        )
```

Jangan melakukan:

```python
result["pkb"]["penalty"] = 0
```

karena nilai original akan hilang.

Harus bisa diketahui:

```text
original
relief
payable
```

---

# 8. Relief Audit Information

Setiap relief yang diterapkan harus dicatat dalam result.

Contoh:

```python
@dataclass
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
```

Contoh result:

```json
{
  "component": "PKB",
  "charge_type": "PENALTY",
  "original_amount": 100000,
  "relief_amount": 100000,
  "payable_amount": 0,
  "program_code": "PEMUTIHAN_2026"
}
```

Hal ini penting untuk:

- audit
- debugging
- frontend
- bukti perhitungan
- laporan
- customer service

---

# 9. TaxReliefService

`TaxReliefService` saat ini merupakan service statis di `app/services/tax_calculator.py`. Program dari database dimuat oleh `HitungTarifUseCase` setelah user memilih ID program, lalu dikonversi menjadi struktur program/rule kalkulator.

```python
TaxReliefService.apply(tax_result, programs, calculation_date)
```

Responsibilities saat ini:

1. Memfilter program aktif berdasarkan tanggal.
2. Memfilter rule aktif dan nominal target yang tersedia.
3. Mengurutkan rule/program berdasarkan priority (angka lebih kecil lebih tinggi).
4. Menerapkan relief tanpa menghitung ulang pajak normal.
5. Mencatat relief pada `applied_reliefs` dan hasil per komponen.

---

# 10. Program Selection

Gunakan tanggal kalkulasi.

Program berlaku jika:

```python
program.active is True
```

dan:

```python
program.start_date <= calculation_date <= program.end_date
```

Tanggal kalkulasi saat ini dibuat oleh `HitungTarifUseCase` dan diteruskan ke kalkulator. Request memilih ID program, bukan tanggal simulasi. Untuk mendukung historical calculation, tambahkan field tanggal request secara eksplisit dan validasi aksesnya.

Pemilihan program pada request:

```python
tax_relief_program_id: int | None = None
```

Jika ID tidak dikirim, `relief_programs=None` dan relief tidak diterapkan.

---

# 11. Avoid Hard-Coding Promo Names

Jangan membuat:

```python
if program.code == "PEMUTIHAN_2026":
    ...
elif program.code == "PROMO_HUT":
    ...
```

Business rule harus berasal dari database.

Program:

```text
PEMUTIHAN_2026
```

Rules:

```text
PKB       PENALTY    WAIVE
SWDKLLJ   PENALTY    WAIVE
```

Program baru:

```text
PROMO_50_DENDA
```

Rules:

```text
PKB       PENALTY    DISCOUNT_PERCENT    50
```

Tidak perlu mengubah Python code untuk membuat program tersebut.

---

# 12. Example Database Configuration

Contoh:

### Program

```text
code            = PEMUTIHAN_2026
name            = Pemutihan Pajak Kendaraan 2026
start_date      = 2026-10-01
end_date        = 2026-12-31
active          = true
priority        = 10
```

### Rules

```text
component   charge_type   relief_type          value
------------------------------------------------------
PKB         PENALTY       WAIVE                100
SWDKLLJ     PENALTY       WAIVE                100
```

Program kedua:

```text
code            = PROMO_PKB
name            = Diskon Denda PKB
priority        = 20
```

Rule:

```text
PKB         PENALTY       DISCOUNT_PERCENT      50
```

---

# 13. Multiple Programs / Stacking

Ini harus ditentukan secara eksplisit.

Behavior request hitung tarif saat ini:

```text
ONE CALCULATION
    ↓
gunakan program dengan ID yang dipilih user
    ↓
apply rules
```

Jangan otomatis melakukan:

```text
PROMO A 50%
+
PROMO B 50%
=
100% discount
```

kecuali business requirement memang mengizinkan stacking.

Tabel program memiliki field:

```text
allow_stacking
```

pada program jika memang diperlukan.

Default:

```text
allow_stacking = false
```

Request hitung tarif saat ini memilih satu program, jadi antarprogram tidak di-stack melalui API. Service tetap mendukung beberapa program jika dipanggil dengan sequence; stacking hanya berjalan jika semua program yang dipilih mengizinkannya. Prioritas terkecil diterapkan lebih dahulu.

---

# 14. Priority

Priority harus digunakan untuk menentukan program ketika beberapa program aktif.

Contoh:

```text
priority 10 = lebih utama
priority 20 = lebih rendah
```

Namun jangan menganggap angka lebih kecil atau lebih besar tanpa mendokumentasikan konvensinya.

Tetapkan satu aturan:

```text
angka priority lebih kecil = lebih tinggi
```

Contoh:

```text
10 PEMUTIHAN
20 PROMO DENDA
30 PROMO UMUM
```

---

# 15. Prevent Negative Amount

Semua relief harus:

```python
relief_amount = min(
    calculated_relief,
    original_amount - already_applied_relief
)
```

Payable:

```python
payable = max(
    Decimal("0"),
    original_amount - total_relief
)
```

Jangan pernah menghasilkan:

```text
payable = -50000
```

---

# 16. Rounding / Decimal

Untuk seluruh nominal pajak gunakan:

```python
Decimal
```

Jangan gunakan:

```python
float
```

Rounding harus konsisten dengan service pajak yang sudah ada.

Jangan membuat aturan rounding baru di `TaxReliefService`.

Gunakan utility rounding yang sudah ada.

---

# 17. Separation of Responsibility

Struktur aktual yang digunakan:

```text
app/
    infrastructure/orm/models.py                 # promo_pajak, promo_pajak_rule
    infrastructure/repositories/tax_relief_repository_impl.py
    domain/repositories/tax_relief_repository.py
    interfaces/api/tax_relief.py                  # CRUD
    schemas/tax_relief_schema.py
    services/tax_calculator.py                    # kalkulasi dan TaxReliefService
    usecases/hitung_tarif_usecase.py               # pemuatan program pilihan
```

Jika project menggunakan struktur berbeda, ikuti convention project yang sudah ada.

Jangan membuat struktur baru hanya demi mengikuti contoh ini.

---

# 18. Existing Tax Service

Service pajak existing harus tetap menjadi source of truth untuk nilai normal.

Alur aktual:

```python
request = CalculateRequest(
    idwp=123,
    kdflow="01",
    tax_relief_program_id=5,
)
result = hitung_tarif_usecase.calculate(request)
```

Jangan:

```python
tax_relief_service.calculate_pkb(...)
```

`TaxReliefService` tidak boleh menghitung ulang PKB.

Dia hanya memodifikasi hasil berdasarkan rule.

---

# 19. API

Tambahkan endpoint CRUD untuk pengguna/admin.

Minimal:

```text
GET    /api/v1/tax-relief/programs
GET    /api/v1/tax-relief/programs/{id}

POST   /api/v1/tax-relief/programs
PUT    /api/v1/tax-relief/programs/{id}
DELETE /api/v1/tax-relief/programs/{id}
```

Rules:

```text
POST   /api/v1/tax-relief/programs/{id}/rules
GET    /api/v1/tax-relief/rules/{id}
PUT    /api/v1/tax-relief/rules/{id}
DELETE /api/v1/tax-relief/rules/{id}
```

Program detail mengembalikan rules terkait. Parameter `active` pada GET list bersifat opsional; tanpa parameter, record aktif dan nonaktif ditampilkan.

Pilih program pada request kalkulasi dengan ID:

```json
{
    "idwp": 123,
    "kdflow": "01",
    "tax_relief_program_id": 5
}
```

Field tersebut juga tersedia pada request `/api/v1/hitung-tarif/cetak`. Jika tidak dikirim, kalkulasi tetap tanpa relief. ID yang tidak ditemukan menghasilkan 404; program nonaktif atau tanggal kalkulasi di luar periode menghasilkan 422.

Response mempertahankan `jumlah_tagihan` sebagai nilai original. Gunakan `jumlah_tagihan_payable` sebagai jumlah yang harus dibayar setelah relief; `components` dan `applied_reliefs` berisi rincian/audit.

UI/admin harus memungkinkan user:

```text
Create Program
    ↓
Set period
    ↓
Add rules
    ↓
Select component
    ↓
Select principal/penalty
    ↓
Select discount/waive
    ↓
Set value
    ↓
Activate
```

---

# 20. Validation

API harus menolak konfigurasi seperti:

```text
DISCOUNT_PERCENT = 150
```

atau:

```text
DISCOUNT_AMOUNT = -100
```

atau:

```text
unknown component = "XYZ"
```

atau:

```text
unknown charge_type = "ABC"
```

atau program:

```text
start_date > end_date
```

---

# 21. Audit

Program/rule merupakan business configuration.

Program dan rule tidak di-hard-delete oleh endpoint CRUD.

Pertimbangkan:

```text
active = false
```

atau soft delete.

Kolom audit yang sudah tersedia:

```text
created_by
updated_by
```

Penghapusan mencatat `updated_by` jika dikirim dan mengubah `active` menjadi false. History/versioning perubahan konfigurasi belum tersedia.

---

# 22. Testing

Buat test minimal berikut.

### Normal

```text
PKB pokok 500000
PKB denda 100000

tanpa promo

payable = 600000
```

### Waive penalty

```text
PKB pokok 500000
PKB denda 100000

waive PKB penalty

payable = 500000
```

### 50% penalty discount

```text
PKB denda 100000
discount = 50%

relief = 50000
payable penalty = 50000
```

### Fixed discount

```text
penalty = 100000
discount = 25000

payable = 75000
```

### Discount greater than amount

```text
penalty = 100000
discount_amount = 150000

relief = 100000
payable = 0
```

### Expired program

```text
program.end_date < calculation_date

program tidak diterapkan
```

### Future program

```text
program.start_date > calculation_date

program tidak diterapkan
```

### Multiple rules

```text
PKB penalty = 100000
SWDKLLJ penalty = 20000

waive PKB penalty
waive SWDKLLJ penalty

total relief = 120000
```

### Multiple programs

Pastikan priority bekerja sesuai aturan.

---

# 23. Logging

Saat melakukan calculation, jangan log hanya:

```text
tax calculated
```

Belum ada log khusus untuk setiap relief. Untuk debugging/audit saat ini, data terstruktur tersedia pada response `applied_reliefs`:

```text
program applied
rule applied
component
charge type
original
relief
payable
```

Namun jangan log data sensitif kendaraan yang tidak diperlukan.

---

# 24. Important Design Constraint

Jangan membuat sistem menjadi generic rule engine penuh pada tahap awal.

Hindari:

```text
arbitrary expression parser
SQL expression
Python eval
user-defined Python code
complex recursive rules
```

Mulai dengan rule terstruktur:

```text
PROGRAM
    ↓
RULE
    ↓
COMPONENT
    ↓
CHARGE TYPE
    ↓
RELIEF TYPE
    ↓
VALUE
```

Contoh:

```text
PEMUTIHAN_2026
 ├── PKB / PENALTY / WAIVE / 100%
 └── SWDKLLJ / PENALTY / WAIVE / 100%
```

Ini sudah cukup fleksibel untuk sebagian besar promo/pemutihan tanpa membuat sistem sulit dipahami.

---

# 25. Expected Final Architecture

Implementasi yang diharapkan:

```text
HitungTarifUseCase
        │
    ├── load selected program from promo_pajak
        ▼
TaxCalculator (normal tax calculation)
        │
        ▼
TaxReliefService
        │
        ├── use request-selected active program
        ├── validate calculation date range
        ├── read rules loaded with program
        ├── sort priority
        ├── apply relief
        └── record applied relief
        │
        ▼
TaxCalculationResult + payable/audit response
```

Hasil akhirnya harus bisa menjelaskan tiga angka:

```text
ORIGINAL
RELIEF
PAYABLE
```

untuk setiap komponen.

Contoh:

```json
{
  "component": "PKB",
  "principal": {
    "original": 500000,
    "relief": 0,
    "payable": 500000
  },
  "penalty": {
    "original": 100000,
    "relief": 100000,
    "payable": 0
  }
}
```

Tambahkan:

```json
{
  "applied_reliefs": [
    {
      "program_code": "PEMUTIHAN_2026",
      "rule_id": 12,
      "component": "PKB",
      "charge_type": "PENALTY",
      "relief_type": "WAIVE",
      "relief_amount": 100000
    }
  ]
}
```

---

# 26. Implementation Notes / Follow-up

Behavior yang sudah diterapkan:

1. Kalkulasi original tidak dihitung ulang atau ditimpa oleh relief.
2. `tax_relief_program_id` bersifat opsional dan memilih maksimal satu program pada API saat ini.
3. Periode program dicek sebelum kalkulasi relief diterapkan.
4. Response memiliki original, relief, payable, dan audit per rule.
5. Program/rule disimpan di database dan CRUD memakai soft-delete.

Pengembangan berikutnya jika diperlukan: eligibility kendaraan/wilayah, pemilihan beberapa program untuk stacking, simulasi tanggal kalkulasi, serta history perubahan konfigurasi.

### Critical requirement

Preserve backward compatibility.

Existing calculation without an active relief program must produce exactly the same result as before.

Therefore:

```python
calculate(vehicle)
```

without applicable relief must remain behaviorally identical to the existing implementation.