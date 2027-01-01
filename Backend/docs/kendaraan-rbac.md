# Kendaraan access and rollout

Deploy both clients and the API with [sheet 03 menu synchronization](../db/RBAC/new/sync_crud_sheet_03.sql) after any initial [menu seed](../db/RBAC/new/kendaraan.sql). Sign in again to refresh permitted menu paths. Every operation needs an active account, the corresponding group flag and an allowed role. Non-administrators also need a matching menu grant. Validation and ownership rules still apply.

| Menu | Groups | Operation |
| --- | --- | --- |
| 03.01. Master | All configured groups | Administrator, adminupt and pendaftaran have CRUD. Others have list and detail reads. Deletion locks the target row and checks area first. |
| 03.02. History | administrator, bapenda, adminpol | Administrator has CRUD. Bapenda reads all areas and adminpol reads locally. |
| 03.03. Blokir | polisi, adminpol, adminupt, penagihan | Penagihan only reads. Others can update the block subject to ownership rules. |
| 03.04. Nopol | polisi, adminpol | Requires a different plate and matching stored chassis when present. |
| 03.05. Masuk | Police, adminupt, pendaftaran | All four groups can read lists and details. Police process and cancel. |
| 03.06. Keluar | Police, adminupt, pendaftaran | All four groups can read lists and details. Adminupt handles UPT approval and cancellation. Police complete the transfer. |
| 03.07. Hapus | adminpol | Read only. Master deletion is a separate permission. |
| 03.08. Migrasi | Police | Read only. |
| 03.09. Cetak STNK | Police | Read only. Printing would save a history record. |
| 03.10. Pengesahan | Police | Read only. |

On Master Kendaraan, administrator, bapenda and dealer always search all regions in the UI. Kendaraan Lokal stays unchecked and disabled for these groups. The detail API allows cross-region reads for administrator, bapenda and dealer. Dealer still requires the [Master menu grant](../db/RBAC/new/grant_dealer_master_kendaraan.sql) and stview. The local filter does not change write permissions.

Police means polisi and adminpol. Block ownership maps those roles to POL, adminupt and penagihan to UPT, and administrator to ADM. Existing ADMIN and PENAGIHAN labels are accepted as aliases. The date for a block is tglblokir. Check migrated records for legacy block dates stored in tglhapus before deployment.

## Verification

Run the backend pytest suite and the frontend production build. The creation-history test uses TEST_DATABASE_URL with temporary PostgreSQL tables. Verify a representative local account per group in staging, including direct form navigation, withdrawn grants, different stinsert and stupdate flags, blocked plates, cross-area searches, SIM-ERI outage handling and actual regional printer requirements.
