# Legacy form and area checks

The API requires an active session, the existing role and CRUD flags, and the matching AppOtor grant for mapped transaction and report endpoints. See [menu mapping](../app/core/menu_policy.py) and [legacy role mapping](../db/RBAC/new/remap_appotor.sql). A parent menu alone does not grant its children. The administrator retains the existing menu exemption. Dashboard metrics and shared reference lookups keep their separate policies.

## Rollout

Deploy the UI and API together. No schema changes are required. Check assigned leaf grants before deployment. Users missing a required grant will receive HTTP 403. Review the current assignments with this read-only query.

```sql
SELECT kdgroup, array_agg(roleid ORDER BY roleid) AS grants
FROM appotor
WHERE roleid LIKE '04.%' OR roleid LIKE '05.%' OR roleid LIKE '09.%'
GROUP BY kdgroup ORDER BY kdgroup;
```

- Pendataan requires 04.01. Cross-area access also requires 04.02. The UI checks this grant before offering Luar Wilayah or continuing to Penetapan.
- Ketetapan uses the account's kabupaten/kota for local users. Legacy ADM, KRD, POL1 and UJR1 map to administrator, bapenda, adminpol and adminjr. Region exemptions do not grant route access. Old plates use the latest history district.
- RT and RW are local except for administrator and adminpol. Missing local assignments deny access.
- Bendahara includes directly coordinated UPTs through masterupt.koordinator. BPP requires a selected bendahara from the caller's own UPT except for administrator.
- Realisasi limits adminupt to its own UPT. Administrator and bapenda can select all regions. The existing report role policy remains in effect.
- SKP Excel is a client-side export available for administrator on monthly Pembayaran reports. It does not prevent users from saving data they can already read.

The two Rekap Penerimaan screens share one report API. Either 04.09. or 05.02. grants that shared report. Its Buku WP and Tunggakan subroutes require 09.02. and 09.05. respectively. The two Daftar Induk arrears views share 09.01.07. because the menu seed has one Data Tunggakan entry.
