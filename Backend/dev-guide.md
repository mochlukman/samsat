# Developer Guide (Teknis) - Auth & AppUser

Dokumen ini menjelaskan cara kerja autentikasi untuk **AppUser** (login/logout/token), cara membuat user, serta mekanisme hashing password di backend ini.

---

## Gambaran Singkat

- Modul AppUser ada di router: `app/interfaces/api/appuser.py`
- Penyimpanan sesi/token: `app/core/session_store.py` (in-memory)
- Hashing & verifikasi password: `app/core/security.py` (bcrypt)
- Tabel DB yang dipakai: `app/infrastructure/orm/models.py` (model `AppUser`, tabel `appuser`)

Base path endpoint AppUser:
- `/api/v1/appuser`

---

## Data Model `appuser` (ringkas)

Field penting (lihat `app/infrastructure/orm/models.py`):
- `userid` (PK, string)
- `kdtahap` (wajib)
- `kdgroup` (wajib)
- `pwd` (string; berisi hash bcrypt atau (legacy) plaintext)
- Lainnya: `idupt`, `idpeg`, `nik`, `nama`, `email`, `created_at/by`, `updated_at/by`

Request/response schema ada di `app/schemas/appuser_schema.py`.

---

## Cara Membuat AppUser

Endpoint:
- `POST /api/v1/appuser/`

Minimal field yang wajib diisi:
- `userid`
- `kdtahap`
- `kdgroup`

Catatan password:
- Jika `pwd` dikirim dalam bentuk **plain** (mis. `"rahasia123"`), backend akan **meng-hash** otomatis sebelum disimpan.
- Jika `pwd` sudah berupa **hash bcrypt** (string yang diawali `$2a$` / `$2b$` / `$2y$`), backend menganggap itu sudah hash dan akan menyimpannya apa adanya.

Contoh payload (disarankan kirim plain password saja):
```json
{
  "userid": "demo01",
  "kdtahap": "0001",
  "kdgroup": "ADMIN",
  "idupt": 1,
  "pwd": "rahasia123",
  "idpeg": 1001,
  "nik": "3273xxxxxxxxxxxx",
  "nama": "Demo User",
  "email": "demo.user@example.com",
  "created_by": "system",
  "updated_by": "system"
}
```

Contoh `curl`:
```bash
curl -X POST "http://127.0.0.1:8000/api/v1/appuser/" \
  -H "Content-Type: application/json" \
  -d "{\"userid\":\"demo01\",\"kdtahap\":\"0001\",\"kdgroup\":\"ADMIN\",\"pwd\":\"rahasia123\"}"
```

---

## Login (Mendapatkan Token)

Endpoint:
- `POST /api/v1/appuser/login`

Request body (lihat `AppUserLoginRequest`):
```json
{
  "userid": "demo01",
  "pwd": "rahasia123"
}
```

Response (lihat `AppUserLoginResponse`):
```json
{
  "access_token": "<token>",
  "token_type": "bearer",
  "userid": "demo01",
  "nama": "Demo User"
}
```

TTL token:
- Saat ini token dibuat dengan TTL **8 jam** (lihat `login_appuser()` di `app/interfaces/api/appuser.py`).

---

## Cara Pakai Token (Authorization Header)

Endpoint yang butuh autentikasi saat ini:
- `GET /api/v1/appuser/me`

Backend menggunakan header:
- `Authorization: Bearer <access_token>`

Contoh `curl`:
```bash
curl "http://127.0.0.1:8000/api/v1/appuser/me" \
  -H "Authorization: Bearer <access_token>"
```

Validasi token dilakukan oleh `get_current_appuser()` di `app/interfaces/api/appuser.py`:
1. Ambil token dari `Authorization: Bearer ...`
2. Ambil `userid` dari session store (`APPUSER_SESSIONS.get_userid(token)`)
3. Ambil user dari DB (`get_by_id(userid)`)

---

## Logout (Mencabut Token)

Endpoint:
- `POST /api/v1/appuser/logout`

Cara kerja:
- Backend akan menghapus token dari session store: `APPUSER_SESSIONS.revoke(token)`

Contoh `curl`:
```bash
curl -X POST "http://127.0.0.1:8000/api/v1/appuser/logout" \
  -H "Authorization: Bearer <access_token>"
```

---

## Di Mana Token Disimpan?

Token AppUser **tidak disimpan di database**. Token disimpan di memori aplikasi (RAM) di:
- `app/core/session_store.py` - variabel global `APPUSER_SESSIONS`

Implementasinya adalah `InMemorySessionStore` dengan struktur:
- `token -> { userid, expires_at }`

Konsekuensi penting:
- Kalau service restart, semua token aktif akan **hilang** (karena hanya di RAM).
- Kalau ada multi-instance (lebih dari 1 server/replica), token akan valid hanya di instance yang membuat token (kecuali ada sticky session / shared store).

---

## Hashing Password (Bagaimana Cara Kerjanya)

Lokasi kode: `app/core/security.py`

Ringkasnya:
- Hash memakai **bcrypt** (`bcrypt.hashpw`).
- Verifikasi memakai `bcrypt.checkpw`.
- Bcrypt efektif untuk panjang password sampai **72 bytes**.
  - Jika password lebih panjang dari itu, backend menormalisasi dengan cara: `sha256(password_bytes)` lalu hasilnya yang di-bcrypt.

Deteksi apakah nilai di kolom `pwd` sudah berupa hash:
- Fungsi `is_password_hash()` menganggap hash bcrypt jika string diawali `$2a$`, `$2b$`, atau `$2y$`.

---

## Perilaku "Legacy Password" (Auto-migrasi saat Login)

Di `AppUserAuthUseCase.login()` (`app/usecases/appuser_auth_usecase.py`) ada logika untuk menangani data lama:

- Jika `pwd` di DB **sudah hash bcrypt**:
  - Sistem memverifikasi dengan `verify_password(plain, hash)`.
- Jika `pwd` di DB **belum hash** (plaintext/legacy):
  - Sistem membandingkan plaintext langsung.
  - Jika cocok, sistem akan **meng-hash** password tersebut dan melakukan **update** ke DB (jadi mulai login berikutnya akan menggunakan bcrypt).

Dengan kata lain: user lama yang masih plaintext akan termigrasi otomatis menjadi bcrypt setelah login pertama yang sukses.

---

## Checklist Cepat (Manual Test)

1. Buat user `POST /api/v1/appuser/` (isi `pwd` plain).
2. Login `POST /api/v1/appuser/login` - simpan `access_token`.
3. Panggil `GET /api/v1/appuser/me` pakai header `Authorization: Bearer ...`.
4. Logout `POST /api/v1/appuser/logout` lalu coba akses `GET /me` lagi (harus 401).
