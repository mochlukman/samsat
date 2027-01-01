# Laporan Jasa Raharja

Apply `db/migrations/021_jasa_raharja.sql` after the existing role and group seeds.
The menu at `/laporan/jasa-raharja` uses grant `09.07.`. Both groups need
`stview` to read and `stinsert` to send. A `jr` account needs a district on its UPT.
An `adminjr` account can select any district and inspect changes across dates
in that district.

## Payment data

The report selects payments by payment date and the treasurer's UPT district.
The individual treasurer list shows active staff and active treasurers. Semua Data
includes historical payments by inactive treasurers. Check the UPT district
assignment if an office has no results. The revenue prefix comes from the first
eight characters of the jasaraharja parameter in infopemda.

Download generates UTF-8 text with 425 ASCII characters per record, a carriage
return after each record and no header. Records combine periods by plate and
use the latest SKP. The report uses the application's Maluku Utara district
codes. Set JR_SAMSAT_ followed by the district code in the backend environment,
for example `JR_SAMSAT_8201=820101`. When absent the download assumes suffix
01, following the example file. Verify each code before operational use.

## Submission

Set JR_SEND_URL and JR_UPDATE_URL to the approved HTTPS endpoints with the
appropriate operation query for each. The client adds the URL-encoded params
argument. Keep query strings out of access logs because they include personal
data. Both URLs and an explicit six-digit code for the district are required.
Restart the backend after configuration.

Test with the partner's staging system first. Verify the DD/MM/YYYY date,
the Samsat code, the infopemda unit and the expiry date. The current system
uses the assessment period end for the legacy YAD function. The original
function definition is absent from the source dump. Verify the JR class fields
against the partner's reference data. The type field uses jnsjr.kodejr matched
by revenue description, which can differ from the synthetic sample.

As in SP_DJREST, submission groups by SKP and does not apply the download's
zero-serial exclusion. The displayed SKP count can differ from the vehicle
count. A JSON HASIL field beginning with 0 followed by a pipe indicates
success. Explicit rejections go to the update endpoint once. On unknown
delivery status, reconcile with the receiving service before another attempt.
