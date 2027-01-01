# Dev Guide (Teknis)

## Menu: Master Kendaraan

Menu “Master Kendaraan” terdiri dari 3 bagian utama:

- **List / Tabel Master Kendaraan**: `src/presentation/pages/menus/KendaraanMasterPage.tsx`
- **Tambah (Tarik Data + 3 step form)**: `src/presentation/pages/form/form-master-kendaraan/FormMasterKendaraan.tsx`
- **Edit (1 halaman, 3 kategori)**: `src/presentation/pages/form/form-master-kendaraan/FormMasterKendaraanEdit.tsx`

### Routing

- List: `/kendaraan/kendaraan-master`
- Tambah: `/kendaraan/kendaraan-master/tambah`
- Edit: `/kendaraan/kendaraan-master/edit/:idwp`

Konfigurasi route ada di:

- `src/app/menuConfig.tsx` (menu hidden untuk tambah & edit)
- `src/app/router/index.tsx` (mapping menu id → component)

### Sumber Data & API

Saat ini ada 2 sumber data yang dipakai bergantung pada flag `useDummy` (per halaman).

#### 1) Dummy (in-memory, untuk UI/flow)

- Dummy store MasterWP: `src/Api/masterwpDummy.ts`
  - `masterWpDummyApi.list()` untuk list di tabel.
  - `masterWpDummyApi.getById()` untuk edit.
  - `masterWpDummyApi.getByNopolParts()` untuk tarik data (dummy) berdasarkan `kodepolisi + objekbadanno + kodelokasi`.
  - `masterWpDummyApi.upsert()` untuk “simpan” (tambah/edit) ke store in-memory.
- Catatan penting:
  - Store dummy **tidak persist** (akan reset ketika refresh/reload).
  - Di form tambah, ada tracking “sudah tersimpan” **in-memory** (Set) supaya:
    - jika nopol sudah disimpan pada sesi yang sama, saat user “Tarik Data” nopol tersebut, form tidak dibuka dan hanya tampil info “Data sudah tersimpan”.

#### 2) API Asli (MasterWP)

- CRUD MasterWP: `src/Api/masterwp.ts` → `masterWpApi`
  - `GET http://127.0.0.1:8000/api/v1/masterwp/` (list)
  - `POST http://127.0.0.1:8000/api/v1/masterwp/` (create)
  - `GET/PUT/DELETE http://127.0.0.1:8000/api/v1/masterwp/{idwp}/`

#### 3) API Tarik Data (SIMERI Pendaftaran)

Dipakai untuk “Tarik Data” (khusus saat `useDummy = false` di form tambah):

- Endpoint: `GET http://127.0.0.1:8000/api/v1/simeri/pendaftaran?objekbadanno={NOPOL}`
- Wrapper & mapping response → draft MasterWP: `src/Api/simeriPendaftaran.ts`

Contoh query yang valid:

- `objekbadanno=DG%205792%20TE` (format input: `DG 5792 TE`)

### Penggunaan `useDummy` (Mode Dummy vs API)

Flag `useDummy` saat ini ada per halaman (bukan global):

- List: `src/presentation/pages/menus/KendaraanMasterPage.tsx` → `useDummy`
  - `true`: tabel ambil dari `masterWpDummyApi.list()`
  - `false`: tabel ambil dari `masterWpApi.list()`
- Tambah: `src/presentation/pages/form/form-master-kendaraan/FormMasterKendaraan.tsx` → `useDummy`
  - `true`: “Tarik Data” dan “Simpan” pakai dummy store
  - `false`: “Tarik Data” pakai SIMERI; “Simpan” pakai `masterWpApi` (catatan: backend POST/PUT bisa saja masih error)
- Edit: `src/presentation/pages/form/form-master-kendaraan/FormMasterKendaraanEdit.tsx` → `useDummy`
  - `true`: load/save pakai dummy store
  - `false`: load/save pakai `masterWpApi` (save edit hanya `PUT` bila `idwp` ada)

### Alur “Tambah Data” (Tarik Data → 3 Step)

File: `src/presentation/pages/form/form-master-kendaraan/FormMasterKendaraan.tsx`

1. User input nomor polisi lalu klik **Tarik Data**
   - Parse nopol menjadi 3 bagian: `kodepolisi`, `objekbadanno`, `kodelokasi`.
   - Jika `useDummy = true`:
     - Data dummy hanya tersedia untuk `kodepolisi = DG`.
     - Jika nopol sudah tersimpan di sesi yang sama → tampil info “Data sudah tersimpan” dan form tidak dibuka.
   - Jika `useDummy = false`:
     - Fetch ke endpoint SIMERI (pendaftaran) dan mapping ke draft MasterWP.
2. User mengisi/mengecek data pada **Form WP** → klik **LANJUT**
   - Saat ini step 1 dianggap “commit” draft:
     - Dummy: `upsert` ke store
     - API: create/update MasterWP (jika backend belum siap bisa gagal)
3. Stepper **tidak bisa diklik**; navigasi antar step hanya lewat tombol **LANJUT**.
4. Pada step 3 klik **SIMPAN**
   - Muncul dialog konfirmasi “Yakin ingin simpan…?”
   - Jika sukses → kembali ke menu list Master Kendaraan.

### Alur “Edit Data”

File: `src/presentation/pages/form/form-master-kendaraan/FormMasterKendaraanEdit.tsx`

- Halaman edit dibuat 1 tampilan (tanpa tombol lanjut), tapi tetap terbagi 3 kategori:
  1) Form WP
  2) Form Data Kendaraan
  3) Form BPKB & STNK
- Klik **SIMPAN** → dialog konfirmasi → jika sukses kembali ke menu list.

### Dialog/Alert (Non-browser alert)

Untuk mengganti `window.alert()` dengan tampilan yang lebih rapi:

- Komponen dialog: `src/shared/ui/AppDialog.tsx`
- Dipakai oleh form tambah & edit untuk:
  - Info (mis. “Data tidak ditemukan”, “Data sudah tersimpan”)
  - Konfirmasi simpan
  - Sukses/gagal simpan
