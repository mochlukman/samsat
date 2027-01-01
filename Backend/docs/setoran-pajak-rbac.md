# Setoran Pajak · app011

## Deployment

Use [the scoped menu seed](../db/RBAC/new/setoran_pajak.sql) after appgroupuser and approle if the installation needs the legacy menu defaults. The existing full remap already includes them. The seed adds missing 05. and 05.01. grants to all four groups, including previously revoked grants. Review local exceptions before applying it. It preserves CRUD flags. Verify vw_bend and vw_setoranupt are installed and coordinator accounts have an idupt. Apply [sheet 03](../db/RBAC/new/sync_crud_sheet_03.sql) after legacy seeds. Deploy backend and frontend together, then refresh cached menu grants by signing in again.

| Group | Read and print | Create, edit and add payments | Delete header |
|---|---|---|---|
| administrator | All units | Yes | Yes |
| bapenda | Own unit and units coordinated through vw_bend.uptidkoord | Yes | No |
| adminupt | Own unit | Yes | Yes |
| penerimaan | Own unit | Yes | Yes |

The middleware requires the method flag and 05.01. for non-administrators. The administrator retains the legacy menu exception and still needs the method flag. All four groups can use the payment picker and bendahara lookup within their allowed units. Direct detail edits and deletes are disabled for every group. Generic transsts and transstsdet routes are read-only for administrators and unavailable to other groups.

## Transaction rules

- Only SKPD (statbayar 3) accepts edits and additional payments. NTPD or nonzero statsts locks the record against writes, including deletion.
- Header creation uses the target UPT acronym and enforces NoSTS uniqueness per unit. Date corrections keep the issued number. The unit cannot change. New and reassigned treasurers and their employees must be active and match that unit.
- Payment date must be on or before the STS date, which cannot exceed the server date. The server validates the entire batch against the same eligibility query as the picker under payment and history locks. Pokok and denda may belong to different headers. The server uses the source amount and account.
- STS printing requires user_signature_id for an active employee in the STS unit. Rekap and rinci can omit it. The server supplies the name and NIP. Clients can use GET /api/v1/setoran-pajak/pegawai?idupt=… for the signer list.
- List responses include can_create, allowed_units (null for all, one ID for an operator, or a list for a coordinator) and per-row can_edit and can_delete. Detail responses include can_edit and can_add_detail.

## Verification

Run pytest on tests/test_setoran*.py, tests/test_audit_remediation.py::test_setoran_unit, tests/test_sinkronisasi_bank_v2.py and tests/test_update_noseri.py. The PostgreSQL integration tests require TEST_DATABASE_URL pointing to an isolated database with the application schema.
