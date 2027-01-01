# Frontend Guide: Tax Relief pada Hitung Tarif

Panduan ini menjelaskan integrasi pilihan tax relief pada modul hitung tarif. Program dipilih secara eksplisit oleh user; bila tidak dipilih, kalkulasi berjalan tanpa relief.

## Endpoint

Semua endpoint menggunakan prefix `/api/v1` dan autentikasi Bearer token.

| Tujuan | Method | Endpoint |
| --- | --- | --- |
| Daftar program | `GET` | `/api/v1/tax-relief/programs?active=true` |
| Detail program dan rules | `GET` | `/api/v1/tax-relief/programs/{program_id}` |
| Hitung tarif | `POST` | `/api/v1/hitung-tarif/calculate` |
| Cetak hitung tarif | `POST` | `/api/v1/hitung-tarif/cetak` |

Daftar program mengembalikan array program. Detail program berisi `rules`, termasuk komponen, jenis charge, tipe relief, nilai, dan status rule.

Contoh item program:

```json
{
  "id": 5,
  "code": "PROMO_PKB_50",
  "name": "Diskon Denda PKB",
  "description": "Diskon 50% denda PKB",
  "start_date": "2026-10-01",
  "end_date": "2026-12-31",
  "active": true,
  "priority": 10,
  "allow_stacking": false,
  "rules": [
    {
      "id": 12,
      "program_id": 5,
      "component_code": "PKB",
      "charge_type": "PENALTY",
      "relief_type": "DISCOUNT_PERCENT",
      "relief_value": 50,
      "priority": 10,
      "active": true
    }
  ]
}
```

## Alur UI

1. Saat halaman hitung tarif dibuka, ambil daftar dengan `GET /api/v1/tax-relief/programs?active=true`.
2. Sediakan pilihan default **Tanpa promo** dengan value kosong. Untuk pilihan promo, simpan nilai `id` program, bukan `code` atau nama.
3. Tampilkan nama, deskripsi, dan periode program. `active=true` belum memastikan program sedang dalam periode, jadi FE dapat menandai program yang belum mulai atau sudah berakhir berdasarkan tanggal lokal. Backend tetap menjadi sumber validasi final.
4. Saat menghitung atau mencetak, sertakan `tax_relief_program_id` hanya jika user memilih program.
5. Setelah berhasil, gunakan `jumlah_tagihan_payable` sebagai nilai yang harus dibayar. Tampilkan detail `components` dan `applied_reliefs` untuk transparansi relief.

Tanggal periode menggunakan format `YYYY-MM-DD`. Jangan mengirim tanggal pilihan promo terpisah; tanggal kalkulasi ditentukan backend.

## Request Hitung

Tanpa promo, gunakan payload hitung tarif seperti biasa dan jangan kirim `tax_relief_program_id`:

```json
{
  "idwp": 123,
  "kdflow": "01",
  "penerbitan_stnk": false,
  "penerbitan_tnkb": false,
  "pengesahan_stnk": false,
  "perpanjangan_stnk": false
}
```

Dengan promo, tambahkan ID program yang dipilih:

```json
{
  "idwp": 123,
  "kdflow": "01",
  "penerbitan_stnk": false,
  "penerbitan_tnkb": false,
  "pengesahan_stnk": false,
  "perpanjangan_stnk": false,
  "tax_relief_program_id": 5
}
```

Kirim request yang sama ke `POST /api/v1/hitung-tarif/cetak` bila user mencetak hasil. Field `tax_relief_program_id` juga didukung pada request cetak.

Contoh dengan `fetch`:

```javascript
const payload = {
  idwp,
  kdflow,
  penerbitan_stnk,
  penerbitan_tnkb,
  pengesahan_stnk,
  perpanjangan_stnk,
};

if (selectedProgramId !== "" && selectedProgramId != null) {
  payload.tax_relief_program_id = Number(selectedProgramId);
}

const response = await fetch(`${apiBaseUrl}/api/v1/hitung-tarif/calculate`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(payload),
});

const result = await response.json();
if (!response.ok) {
  throw result;
}

const calculation = result.data;
```

Sesuaikan sumber token, nama variabel, dan penanganan error dengan HTTP client aplikasi.

## Response dan Tampilan Nilai

Response hitung menggunakan wrapper `data`. Field nominal lama tetap berisi nilai original. Jangan mengganti nilai original dengan hasil setelah relief.

- `jumlah_tagihan`: total original sebelum relief.
- `jumlah_tagihan_payable`: total final yang harus dibayar.
- `components`: original, relief, dan payable per komponen.
- `applied_reliefs`: rule yang benar-benar diterapkan, termasuk program dan jumlah relief.

Contoh ringkas:

```json
{
  "status": "success",
  "data": {
    "jumlah_tagihan": 3294250,
    "jumlah_tagihan_payable": 3234250,
    "components": [
      {
        "component_code": "PKB",
        "principal": 3000000,
        "penalty": 120000,
        "principal_relief": 0,
        "penalty_relief": 60000,
        "principal_payable": 3000000,
        "penalty_payable": 60000,
        "payable": 3060000
      }
    ],
    "applied_reliefs": [
      {
        "program_id": 5,
        "program_code": "PROMO_PKB_50",
        "program_name": "Diskon Denda PKB",
        "rule_id": 12,
        "component_code": "PKB",
        "charge_type": "PENALTY",
        "relief_type": "DISCOUNT_PERCENT",
        "relief_value": 50,
        "original_amount": 120000,
        "relief_amount": 60000,
        "payable_amount": 60000
      }
    ]
  }
}
```

Pada response `POST /api/v1/hitung-tarif/cetak`, hasil kalkulasi berada di `data.cetak_payload`; gunakan `data.cetak_payload.jumlah_tagihan_payable` dan rincian relief di dalam object tersebut.

Format rupiahkan angka di FE. Untuk nilai dalam `components` dan `applied_reliefs`, gunakan `payable`, `relief_amount`, dan `payable_amount` sesuai konteks; jangan menghitung ulang relief di frontend.

## Error yang Perlu Ditangani

| HTTP status | Makna | Respons UI |
| --- | --- | --- |
| `401` | Token tidak tersedia atau tidak valid | Jalankan alur login/refresh token aplikasi. |
| `403` | User tidak memiliki permission endpoint | Tampilkan pesan akses ditolak. |
| `404` | ID program tidak ditemukan | Muat ulang daftar promo dan minta user memilih ulang. |
| `422` | Program nonaktif atau tanggal kalkulasi di luar periode | Beri tahu user promo tidak berlaku; muat ulang pilihan promo. |

Pesan periode dari backend: `Calculation date is outside the selected tax relief program period`. Validasi tanggal di FE hanya untuk membantu pemilihan; jangan menjadikannya pengganti validasi backend.

## Batas Integrasi Saat Ini

- Satu request hanya memilih satu `tax_relief_program_id`; `allow_stacking` tidak membuat beberapa program otomatis diterapkan.
- Program aktif yang sudah kedaluwarsa dapat muncul dari daftar `active=true`; cek periodenya untuk tampilan dan tangani HTTP 422 sebagai hasil final dari backend.
- `applied_reliefs` kosong berarti tidak ada relief yang diterapkan.
- Tanpa program pilihan, `jumlah_tagihan_payable` sama dengan `jumlah_tagihan` dan daftar relief kosong.