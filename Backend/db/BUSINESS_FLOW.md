# e-SAMSAT Maluku — business-flow and persistence map

## Purpose and evidence limits

This document describes the visible workflows and database writes in this deployed
application, as a migration aid. The site is ASP.NET Web Forms / VB.NET and its
page classes are precompiled into `bin/*.dll`; this workspace has the `.aspx`
markup but no original `.vb`/`.cs` source, project file, SQL schema, or database
backup for the legacy application. I inspected the markup, application
configuration, SQL strings embedded in the local assemblies, and
`kamusdata.md`.

**How to read the mutation map**

- **Verified** means an `INSERT`, `UPDATE`, or `DELETE` string was found in the
  application assembly and its target table is named below.
- Assemblies contain multiple pages' classes, so some writes can only be
  associated with a workflow group—not a specific button/event handler—with
  the evidence available. Such links are marked **probable**.
- This is not a complete schema or transaction specification. Dynamic SQL,
  stored procedures, database triggers, and service-side writes may not appear
  as literal SQL strings. No transaction boundaries, constraints, or rollback
  behavior could be verified.
- The SQL text is intentionally summarized; this document does not reproduce
  deployment secrets or connection details from configuration.

## Application-wide business flow

1. **Authenticate and authorize.** Users enter through `login.aspx`; the
   application identifies the user, group, expiry/active status, and allowed
   menu/form functions. The main shell renders the accessible menu and the
   home page shows recent/summary data.
2. **Maintain reference data.** Administrators maintain vehicle/tariff,
   revenue-account, office, bank, employee, and geographic reference data.
   Operational forms depend on these records for selection lists and
   calculations.
3. **Register a taxpayer and object.** Operators create or update taxpayer,
   owner, vehicle, and supporting registration details. Separate workflows
   handle dealer-originated new vehicles, heavy equipment, and migration.
4. **Capture and calculate a liability.** Operators can simulate an amount,
   collect data, submit an assessment request, and create an assessment /
   payment notice. The form family covers PKB, BBN, Jasa Raharja, STNK-related
   fees, and configured provincial/opsen allocations.
5. **Record payment and remit receipts.** Payment is attached to a notice;
   payment history and paid/outstanding amounts are updated. A separate
   treasury workflow groups deposits and registers STS.
6. **Follow up unpaid liabilities.** Operators prepare and manage warning /
   collection letters, status, reward/payment dates, and uploaded letter
   documents.
7. **Print and reconcile.** Reports query taxpayer, assessment, payment,
   revenue, collection, and account data; most offer date/period and office
   filters and PDF/XLS/DOC output.

The flow is not strictly linear: registration, data capture, assessment,
payment, and collection forms include search/edit actions and can revisit
previous records.

## Business modules and database mutations

### 1. Access, users, groups, and permissions

**Pages:** `login.aspx`, `logout.aspx`, `security/UserApp.aspx`,
`security/GroupUser.aspx`, `security/HakAkses.aspx`,
`security/HakAkses2.aspx`, `security/HakAkses3.aspx`.

**Flow:** Maintain user accounts and groups; assign menu/function access to
groups; use those grants to expose application functions. User forms expose
user ID, name, group, expiry, and password. Permission forms provide
group/function/menu-oriented access configuration.

**Verified writes:**

| Table | Insert | Update | Delete | Meaning |
|---|---:|---:|---:|---|
| `tblUser` | yes | yes | yes | Create/edit/remove an application account; insert sets active and expiry/group/password fields. |
| `tblGroupUser` | yes | yes | — | Create/edit group name, description, and level. |
| `tblGroupFungsi` | yes | yes | yes | Add/change/remove group-to-function/menu permissions. |

Authentication and menu access read these records; no separate login-time
write was verified in the available SQL strings.

**Other security pages:** `security/HistorySKP.aspx` searches/prints assessment
history and has no verified write. `security/DataBase.aspx` exposes an
“Hapus NTPD” action; its underlying target and exact mutation could not be
resolved from available SQL strings and must be confirmed before porting. The
data dictionary has NTPD fields on `transdatakohir` and `transsts`, but that
does not establish which row(s) this action deletes or updates.

### 2. Taxpayer, vehicle, and registration operations

**Pages:** `penetapan/Pendaftaran.aspx` (app001),
`penetapan/Dealer.aspx` (app010), `penetapan/AlatBerat.aspx` (app013),
`penetapan/Migrasi.aspx` (app006), `penetapan/ValidBPKB.aspx` (app012).

**Flow:** Search/register/edit an owner and taxable object; maintain owner,
vehicle, registration, and location data; handle new dealer vehicles and
heavy-equipment records; move/migrate records; validate BPKB information.
Visible form fields include plate/current and former numbers, owner/business
identity, address, contact data, chassis/engine, make/model/year, registration
dates, STNK/BPKB, vehicle use, and geographic location.

**Verified writes and probable page association:**

| Table | Operations | Data written / behavior |
|---|---|---|
| `MsWPData` | insert, update, delete | Main taxpayer/object snapshot: owner and business identity/contact/address, current and former registration numbers, vehicle attributes, STNK/BPKB and registration dates, location, block/removal/migration flags, and audit user/time. |
| `MsWP` | insert, update, delete | Object-to-taxpayer / business relationship and business/activity type; audit user/time. |
| `MsKBData`, `MsKB` | insert, update, delete | **Probable Dealer/new-vehicle workflow:** vehicle/dealer identity and attributes in `MsKBData`, related revenue-type/detail rows in `MsKB`. |
| `MsABData`, `MsAB` | insert, update, delete | **Probable heavy-equipment workflow:** equipment identity and attributes in `MsABData`, related revenue-type/detail rows in `MsAB`. |
| `MsWPData` (migration fields) | update | Migration/registration flow changes registration number and location/classification data; exact command-to-page linkage is not exposed by the precompiled shared assembly. |

The insert paths include audit fields. Some registration variants create both
the person/object data and a related `MsWP` row. Do not assume the multi-table
write is atomic until transaction handling is checked against source/database.

### 3. Simulation, data collection, and assessment

**Pages:** `penetapan/Simulasi.aspx` (app002),
`penetapan/Pendataan.aspx` (app003),
`penetapan/Pengajuan.aspx` (app005),
`penetapan/Penetapan.aspx` (app004),
`penetapan/Ketetapan.aspx` (app008).

**Flow:** Simulate charges from an object and tariff/reference selection; capture
or update assessment inputs; queue an object for assessment; issue/update an
assessment (kohir/SKP), payment deadline, amount due, validations, and flow
status. The assessment UI exposes payment period, notice number, due date,
payment/collection details, and provincial/opsen amounts.

**Verified writes:**

| Table | Operations | Data written / behavior |
|---|---|---|
| `Pengajuan` | insert, delete | Add/remove a taxpayer/object (`WPID`) from an assessment-request queue, with jurisdiction and audit fields. |
| `PendataanByOmzet` | insert, update | Create/update a data-capture record with object, period, owner, turnover/base, tariff, flow and status fields; data-capture date is also written to `MsWP`. |
| `PendataanByOmzetDtl` | insert, update | Add/update detailed business/location/tariff rows; link details to an assessment number; aggregate detail tariffs back to the parent capture record. |
| `NomorKohir` | insert, update | Create/update assessment identity, period, assessment date, due date, object/owner, collector and validation/status fields. |
| `PenetapanByOmzet` | insert, update | Persist liability rows by object/assessment: period, turnover/base, tariff, flow/status, paid amount, paid flag/date, shortfall, penalty/increase, due date, and provincial/opsen allocation. |

The `ByOmzet` table names indicate a turnover-based path; do not treat these as
the complete schema for every vehicle tax path without checking the database.
`Simulasi.aspx` has no verified DML string associated with it and appears
calculation/preview oriented. The precise split between data capture,
assessment, and correction commands is **probable** because the relevant
classes are compiled together.

### 4. Payment and treasury deposits

**Pages:** `penetapan/Penyetoran.aspx` (app007),
`rekening/Setoran.aspx` (app011).

**Flow A — taxpayer payment:** Search by plate, former number, owner, SKP,
notice/serial, payment code, or NTPD; select cash or bank deposit; record
payment and print a notice/TBP.

**Verified writes associated with the operational assembly:**

| Table | Operations | Data written / behavior |
|---|---|---|
| `SetoranHist` | insert, update | Payment history with assessment/sequence, date, paid and penalty amounts, transaction/payment references, payer, STS/STSDenda, notes, cashier and audit fields. Existing rows can be updated with cashier or receipt references. |
| `PenetapanByOmzet` | update | Payment amount, paid state/date, remaining amount, and related assessment amounts. |
| `NomorKohir` | update | Payment/assessment validation flags and shortfall/collection-related fields. |

**Flow B — office deposit / STS:** Create a deposit header for an office,
treasurer, STS number, date, status, and notes; add revenue-type/amount details;
edit or delete the header/details; reconcile STS references on payment history.

**Verified writes:**

| Table | Operations | Data written / behavior |
|---|---|---|
| `SetoranUPTHdr` | insert, update, delete | Office deposit header: office, treasurer, STS, deposit date, status, notes, and audit fields. |
| `SetoranUPTDtl` | insert, update, delete | Deposit line items by revenue type and amount; linked to the header. |
| `SetoranHist` | update | Add/remove or reconcile STS/STSDenda references and audit fields against payment history. |

The exact payment confirmation boundary and whether any external bank response
is involved are not fully verifiable from the packaged source.

### 5. Collection and warning letters

**Pages:** `penetapan/Penagihan.aspx` (app009),
`cetak/CetTeguran.aspx` (lap008).

**Flow:** Find outstanding assessments; create warning/teguran entries with
sequence, period, amount components, signer and officer; update letter status,
dates, and coordinates; attach a scanned/generated document; report by
period/type, including reward/payment follow-up.

**Verified writes:**

| Table | Operations | Data written / behavior |
|---|---|---|
| `SuratTeguranHist` | insert, update, delete | Assessment-linked warning history: sequence, letter number/date/type, status, and audit fields. |
| `Penagihan` | insert, update, delete | Collection letter: assessment/object, sequence and period, letter date, principal and penalty components, signer/officer, status, follow-up/status dates, coordinates, reward/paid dates, document content and extension. |
| `NomorKohir` | update | Collection-related assessment date/description/collector and shortfall information. |
| `PenetapanByOmzet` | update | Penalty, increase, amount due, shortfall date, and in some paths provincial/opsen penalty allocations. |

`Penagihan` writes were found in the report/collection assembly; the exact
event/page split between the operational and print screens is **probable**.
Document payload storage format and maximum size are unknown.

### 6. Geographic reference data

**Pages:** `wilayah/MsKota.aspx` (msp002),
`wilayah/MsKecamatan.aspx` (msp003),
`wilayah/MsKelurahan.aspx` (msp004), `wilayah/MsRW.aspx` (msp005),
`wilayah/MsRT.aspx` (msp006), `wilayah/MsLibur.aspx` (msp010).

**Flow:** Maintain the parent-child location hierarchy and local holidays;
location forms include active/inactive status and address/contact/postal data.

| Table | Operations | Notes |
|---|---|---|
| `MsKota` | insert, update | City/regency and province; update includes status. |
| `MsKecamatan` | insert, update | District and parent city; address/telephone/fax and status. |
| `MsKelurahan` | insert, update | Village, parent district, address/post code/contact and status. |
| `MsRW` | insert, update | RW and parent location. |
| `MsRT` | insert, update | RT and parent RW. |
| `MsLibur` | insert, update, delete | Holiday date, jurisdiction and description. |

Insert paths for city/district/village/holiday initialize active/status or audit
values where present; routine edits carry user/time audit fields.

### 7. Vehicle and tariff reference data

**Pages:** `tarif/JenisKendaraan.aspx` (msp018),
`tarif/Merk.aspx` (msp019), `tarif/ModelKendaraan.aspx` (msp018),
`tarif/JenisTarif.aspx` (msp017), `tarif/DaftarTarif.aspx` (msp016).

**Flow:** Maintain vehicle category, make/model, tariff type and tariff values
used by simulation and assessment.

| Table | Operations | Notes |
|---|---|---|
| `MsJenisKendaraan` | insert, update | Vehicle category and Jasa Raharja class/group data. |
| `MsMerk` | insert, update | Vehicle make. |
| `MsModel` | insert, update | Model linked to vehicle category and registration class. |
| `MsJenisTarif` | insert, update | Tariff type, name, owner and category. |
| `MsTarifKompleks` | insert, update | Tariff schedule/value/status and tariff type. |

No delete string was found for these tariff/reference tables. Exact tariff
calculation precedence and effective-date rules require the database contents
and compiled calculation logic. The markup assigns both `JenisKendaraan.aspx`
and `ModelKendaraan.aspx` the form ID `msp018`; check whether this duplicate is
intentional before reproducing form-level authorization.

### 8. Revenue accounts, targets, and accounting deposits

**Pages:** `rekening/Rekening.aspx` (msp001),
`rekening/RekeningAPBD.aspx` (msp000), `rekening/Target.aspx` (msp008),
`rekening/Setoran.aspx` (app011).

**Flow:** Maintain revenue classifications and APBD account hierarchy; assign
targets by revenue type/year and by geography; record deposit totals/details.

| Table | Operations | Notes |
|---|---|---|
| `MsJenisPendapatan` | insert, update | Revenue type/name, flag/type, account code, parent and status. Used by operational revenue details. |
| `MATANGD` | insert, update | APBD account chart entry: key/level/period/name/type and parent-account key. |
| `MsTargetPendapatan` | insert, update | Annual target per revenue type and status. |
| `MsTargetWilayah` | insert, update | Annual target value per revenue type and jurisdiction. |
| `SetoranUPTHdr`, `SetoranUPTDtl` | insert, update, delete | See the treasury-deposit flow above. |

The assembly also updates `TransactionControl.LastNum/LastDate` by revenue
type; this is a running-number side effect and should be preserved wherever
the replacement creates numbered records. Whether the update is atomic with
the record insert was not established.

### 9. Office, staff, bank, kiosk, and application settings

**Pages:** `setting/SKPDUPT.aspx` (msp009),
`setting/Pegawai.aspx` (msp012), `setting/Bendahara.aspx` (msp014),
`setting/Bank.aspx` (msp013), `setting/DataKiosk.aspx` (msp011),
`setting/RunningText.aspx` (msp020), `setting/DataUmum.aspx` (msp007).

**Flow:** Maintain office hierarchy and settlement configuration, staff,
treasurers/bank accounts, banks, kiosk content, running text, and general
parameters. UI exposes active/inactive states and, for office configuration,
non-cash/NTPD and SKPD-related fields.

| Table | Operations | Notes |
|---|---|---|
| `MsUPT` | insert, update | Office hierarchy, codes, name/address/contact, office role/signatory, account/export settings and status. Status updates can cascade to child offices. |
| `MsPegawai` | insert, update | Staff identity, role/rank, linked user/office and status. |
| `MsBendahara` | insert, update | Treasurer, bank, account/name, coordinator and status. |
| `MsBank` | insert, update | Bank identity/name/code/acronym/branch/address and status. |
| `MsKiosk` | insert, update, delete | Kiosk hierarchy, code, display data, level/status. |
| `MsText` | update | Running-text content and audit fields. |
| `GeneralParameter` | update | General application settings. Exact key/value schema is unavailable. |

The code also updates `TransactionControl` as described above; that is an
operational side effect, not merely a settings-page write.

## Candidate mapping to `kamusdata.md`

`kamusdata.md` documents a V@LIDSAMSAT schema (including an ERD and
PostgreSQL-style types) sourced from `db/V@LIDSAMSAT.sql`. Its entities are
not named like the legacy SQL tables in the precompiled Web Forms application.
The following is therefore a **candidate semantic crosswalk**, not a verified
SQL migration or proof that the legacy app already uses that schema.

| Legacy table(s) written by this app | Candidate entity/ies in `kamusdata.md` | Evidence / migration note |
|---|---|---|
| `MsWPData` | `masterwp` | Strong semantic match: owner/vehicle registration, plate, STNK/BPKB, dates, block/mutation and location fields. Target uses `idwp` and normalized location/reference IDs. |
| `MsWP` | `masterwpdata` | Strong semantic match for the taxpayer/object-to-income-type relation (`WPID`, object ID, business type); target relation has `idwp` and `idjnsd`. Verify how legacy `TglPendataan` and multi-type associations map. |
| `MsKBData`, `MsKB` | `masterkb`, `masterkbdet` | Strong semantic match for dealer/new-vehicle header and revenue-type detail. |
| `MsABData`, `MsAB` | `masterab`, `masterabdet` | Strong semantic match for heavy-equipment header and revenue-type detail. |
| `NomorKohir` | `transdatakohir` | Strong match for kohir, object, period, collector, validation, NTPD and bank fields. |
| `PenetapanByOmzet` | `transpenetapan` | Strong match for assessment amount, due date, flow, paid/shortfall, penalty, and province/city opsen fields. Confirm legacy IDs and assessment cardinality. |
| `PendataanByOmzet`, `PendataanByOmzetDtl` | `transpendataan`, `transpendataandet` | Strong match for SPT/data-capture header and business/tariff detail. Target detail references `idpenetapan`; preserve that relationship. |
| `SuratTeguranHist`, `Penagihan` | No direct letter table found | `transpenetapan.jmlperingatan` may preserve a warning count, but it does not represent letter number/date, officer, status, coordinates, or document bytes. `masterhistory` is an object snapshot, not an evidenced letter store. Treat this as a target-schema gap until resolved. |
| `SetoranHist` | Partial fields in `transpenetapan`; no independent payment-history table found | Target assessment has `statbayar`, `tglbayar`, and `jmlbayar`; this may not preserve multiple receipts, transaction references, STS links, payer, cashier, and reversals. Design/confirm a separate payment ledger if those legacy behaviors must survive. |
| `SetoranUPTHdr`, `SetoranUPTDtl` | `transsts`, `transstsdet` | Strong semantic match for STS header and revenue-account lines. Target uses `idsts`, `idupt`, `idbend`, `nosts`, `idrekd`, and `nilaists`. |
| `MsJenisPendapatan`, `MATANGD` | `masterjnspendapatan`, `masterrekd` | Candidate revenue-type and regional-account hierarchy. Confirm old account codes, parent hierarchy, and status semantics. |
| `MsTargetPendapatan`, `MsTargetWilayah` | No direct target table found | Annual and per-jurisdiction targets are not represented by an obvious table in the dictionary. |
| `MsKota`, `MsKecamatan`, `MsKelurahan`, `MsRW`, `MsRT`, `MsLibur` | `masterkabkota`, `masterkecamatan`, `masterkelurahan`, `masterrw`, `masterrt`, `masterlibur` | Strong geographic/holiday matches. Target adds province and explicit parent IDs; check legacy key/code conversions. |
| `MsBank`, `MsBendahara`, `MsUPT`, `MsPegawai`, `MsKiosk`, `MsText` | `masterbank`, `masterbendahara`, `masterupt`, `masterpegawai`, `masterkiosk`, `masterteks` | Strong semantic matches; target has more explicit foreign keys and audit columns. |
| `MsMerk`, `MsJenisKendaraan`, `MsModel`, `MsJenisTarif`, `MsTarifKompleks` | `mastermerk`, `jnskendaraan` / `jnskatkendaraan`, `jnstarif`, `mastertarif`, `mastertarifnjop` | Candidate tariff/reference crosswalk. The new schema separates vehicle/category/tax/flow/plate and NJOP dimensions; exact legacy-to-target tariff logic needs business/data validation. |
| `tblUser`, `tblGroupUser`, `tblGroupFungsi` | `appuser`, `appgroupuser`, `approle`, `appotor` | Candidate access-control mapping, not one-to-one. Target separates menu/role definitions, group-role assignments, and group CRUD flags. Map effective grants before replacing authorization. |
| `GeneralParameter`, `TransactionControl` | No direct match established | `infopemda`, `masterflow`, or other configuration entities may cover some settings, but neither parameter storage nor number sequencing can be assigned safely from names alone. |

### Relationships and fields the dictionary clarifies

- The target ERD models `masterwp` as the root object with related
  `masterwpdata`, `transdatakohir`, and `masterhistory` rows. `masterwpdata`
  links the object to a revenue/data type; `transdatakohir` carries the
  assessment/notice identity and links to `transpenetapan`.
- `transpenetapan` has separate principal/tariff, penalty, increase, payment,
  shortfall, workflow, and provincial/city opsen fields. The replacement should
  not collapse these into one total.
- `transpendataan` and `transpendataandet` represent the data-capture header
  and detail; `transhistpendataan`, `transhistpendataandet`, and
  `transhistpenetapan` indicate explicit history/snapshot structures in the
  target design.
- `transsts` and `transstsdet` are header/detail, with deposit/account/amount
  and NTPD fields. The dictionary does not show a complete equivalent for the
  legacy payment receipt history or collection letter/document payloads.
- `masterflow` and `masterhapusdenda` are candidate target entities for
  workflow and penalty-waiver rules. Their presence does not prove equivalence
  to the legacy `Web.config` values or exemption behavior.

### 10. Reports, history, and print outputs

**Pages:** `cetak/CetDaftarInduk.aspx` (lap001),
`cetak/CetJR.aspx` (lap002), `cetak/CetRPPT.aspx` (lap003),
`cetak/Piutang.aspx` (lap004), `cetak/CetDaftarSKP.aspx` (lap005),
`cetak/CetBukuWP.aspx` (lap006), `cetak/CetRealisasi.aspx` (lap007),
`cetak/CetTeguran.aspx` (lap008), `cetak/CetBPP.aspx` (lap009),
`cetak/CetPenerimaan.aspx` (lap010),
`cetak/CetPenerimaanTgk.aspx` (lap011), and
`security/HistorySKP.aspx`.

These pages generate operational/financial reports: taxpayer/vehicle registers,
Jasa Raharja data, period summaries, receivables and provision, assessment
lists, taxpayer books, revenue realization, warning letters, treasurer BPP,
receipts, and arrears receipts. Filters include period, office, jurisdiction,
vehicle type/plate, account, and output format. **No report-only DML was
verified**, except the collection-letter management behavior described above.
`CetJR.aspx` also exposes a “KIRIM DATA” action and a download link, so its
workflow includes an external data-transfer/file step in addition to reporting;
the remote contract and retry/error behavior could not be verified.
Generated documents/files are outputs, not proven database records.

### 11. Shared shell and date helpers

**Pages/resources:** `esam.master`, `header.aspx`, `index.aspx`, `main.aspx`,
`login.aspx`, `logout.aspx`, `menu.xsl`, `include/Calendar.aspx`, and
`include/Cal2.aspx`.

The master page renders navigation and page content; calendar helpers select
dates. No database mutation was verified for these shell/helper pages. Menu
structure is transformed from application-provided XML; group/function
permissions are persisted in `tblGroupFungsi`.

## Cross-cutting persistence rules seen in SQL

- Many inserts/updates stamp `UserUpd` and `DateUpd`; preserve the actor and
  timestamp in the replacement.
- Many master inserts initialize `[Status]` to active (`1`); edits can toggle
  status rather than deleting. Physical deletes were found for `MsLibur`,
  collection/receipt details, queue rows, user/permission rows, and kiosks.
- Several workflows persist a parent plus details in separate tables. Preserve
  the relationship keys (`WPID`, `KohirID`, header/detail IDs, and revenue
  type IDs) and confirm transaction boundaries.
- Assessment/payment values include principal, penalty, increase, shortfall,
  and provincial/opsen components. Do not flatten these into a single amount.
- Workflow IDs, forms, exemptions/discounts, limits, and other business rules
  are configuration-driven. The checked-in `Web.config` is a deployment
  configuration, not a canonical rule catalog; treat its current values as
  environment-specific and confirm them with business owners before copying.
  Examples in this configuration include flow codes `11`, `21`, `22`, `44`,
  and `31` for the named `strFlow*` settings; the configured SKP date bounds
  and maximum penalty months also affect calculation/eligibility.

## Migration validation checklist

1. Obtain the real database schema, constraints, triggers, stored procedures,
   views, and representative anonymized records. Confirm all tables and keys
   listed above, especially the `ByOmzet` paths and report/letter storage.
2. Obtain original VB source or decompile/review the precompiled assemblies to
   map each SQL statement to its exact event, authorization check, and
   transaction boundary. Explicitly resolve `Hapus NTPD`.
3. Capture end-to-end fixtures for new registration, edit/migration, simulation,
   data capture, assessment, cash/bank payment, STS deposit, collection letter,
   and deletion/cancellation. Compare every changed row, audit stamp, generated
   number, and printed document.
4. Confirm reference-data lifecycle rules (active flag vs physical delete),
   payment reversals/corrections, rounding, date cutoffs, period/flow IDs,
   penalty and opsen calculations, discounts/exemptions, and external-service
   effects.
5. Reconcile report totals against stored payment/assessment rows for daily,
   monthly, arrears, geography, account, and province/opsen variants.
6. Keep secrets and environment-specific integration endpoints out of this
   document and out of the replacement's source code; external service
   contracts and credentials must be migrated through approved configuration.
