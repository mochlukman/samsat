# Backend

## Ringkasan
Backend ini menggunakan FastAPI dengan struktur Clean Architecture sederhana untuk modul user.

## Developer Guide (Dummy)
**Developer:** Anisa Putri  
**Role:** Backend Engineer  
**Kontak:** anisa.putri@example.com  
**Jam kerja:** Senin–Jumat, 09.00–18.00 WIB  

### Setup Lokal (ringkas)
1. Buat virtual environment dan aktifkan.
2. Install dependensi.
3. Jalankan aplikasi.

Contoh (sesuaikan dengan environment Anda):
```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Setup Environment IDE (Visual Studio Code)
Langkah berikut agar pemula bisa langsung menjalankan dan menambahkan endpoint baru.

1. **Install VS Code dan ekstensi Python.**  
   - Install VS Code dari https://code.visualstudio.com  
   - Install ekstensi **Python** (Microsoft).

2. **Buka project di VS Code.**  
   - `File` ➜ `Open Folder...` ➜ pilih folder repo (`/workspace/Backend`).

3. **Buat virtual environment.**  
   Buka terminal di VS Code (`Terminal` ➜ `New Terminal`), lalu jalankan:
   ```bash
   python -m venv .venv
   ```

4. **Aktifkan virtual environment.**  
   - macOS/Linux:
     ```bash
     source .venv/bin/activate
     ```
   - Windows (PowerShell):
     ```powershell
     .venv\Scripts\Activate.ps1
     ```

5. **Pilih interpreter Python.**  
   - `Ctrl+Shift+P` ➜ ketik **Python: Select Interpreter**  
   - Pilih interpreter dari `.venv`.

6. **Install dependensi.**
   ```bash
   pip install -r requirements.txt
   ```

### Troubleshooting: `pip` error `No module named 'pip._vendor.typing_extensions'`
Jika `pip` di virtualenv rusak/corrupt (contoh error di atas), perbaiki dengan `ensurepip` lalu ulangi install dependency:

- Windows (PowerShell):
  ```powershell
  .venv\Scripts\python.exe -m ensurepip --upgrade
  .venv\Scripts\python.exe -m pip --version
  .venv\Scripts\python.exe -m pip install -r requirements.txt
  ```
- Jika masih gagal, buat ulang virtualenv:
  ```powershell
  Remove-Item -Recurse -Force .venv
  python -m venv .venv
  .venv\Scripts\Activate.ps1
  python -m pip install -r requirements.txt
  ```

### Troubleshooting: `ModuleNotFoundError: No module named 'pydantic_core._pydantic_core'`
Ini biasanya terjadi karena `pydantic-core` ter-install tanpa file binary Windows (`*.pyd`) atau install-nya corrupt.

- Perbaiki dengan reinstall pakai wheel (Windows/PowerShell):
  ```powershell
  .venv\Scripts\python.exe -m pip install --upgrade --force-reinstall --no-cache-dir --only-binary=:all: pydantic-core pydantic
  ```
- Jika masih error, buat ulang `.venv` lalu install ulang dependency (lihat langkah di atas).

7. **Jalankan aplikasi.**  
   ```bash
   uvicorn app.main:app --reload
   ```

8. **Uji endpoint awal.**  
   Buka browser: `http://127.0.0.1:8000/docs` untuk Swagger UI.

## Deskripsi Folder

### Root
- `README.md` — Dokumentasi project.
- `app/` — Source code aplikasi (FastAPI + Clean Architecture).
- `docs/` — Dokumen pendukung (mis. `dev-guide.docx`).

### `app/`
- `main.py` — Entry point FastAPI, registrasi router.
- `core/` — Konfigurasi inti (mis. database).
  - `database.py` — SQLAlchemy engine, session, dan `Base`.
- `domain/` — Entity dan kontrak (interface) bisnis.
  - `entities/` — Dataclass entity (mis. `User`).
  - `repositories/` — Abstract repository (kontrak).
- `usecases/` — Logika use case (orchestrator bisnis).
- `infrastructure/` — Implementasi teknis (ORM, repository).
  - `orm/` — Model SQLAlchemy (mis. `UserModel`).
  - `repositories/` — Implementasi repository berbasis DB.
- `interfaces/` — Layer antarmuka aplikasi.
  - `api/` — Router FastAPI (endpoint).
- `schemas/` — Pydantic schema untuk request/response.
- `tesapi` — File SQLite database lokal (lihat `core/database.py`).

## Unit Testing
Semua unit test diletakkan di folder `tests/` dan dijalankan dengan `pytest`.

Contoh menjalankan test secara lokal:
```bash
pytest
```

### Rekomendasi Task Unit Test (`/tests`)
Daftar tugas yang disarankan untuk memperluas cakupan unit test:
1. **Core security (hashing & verifikasi password).**  
   - Uji `hash_password`, `verify_password`, dan `is_password_hash` untuk input normal dan panjang.
2. **Use case user.**  
   - Uji `create_user`, `update_user`, `delete_user` menggunakan repository fake/in-memory.
3. **Use case table & dynamic record.**  
   - Uji alur `get`, `create`, dan error handling ketika repository melempar exception.
4. **Repository & ORM boundary.**  
   - Uji mapping entity ↔ ORM menggunakan database SQLite in-memory (fixture).
5. **FastAPI router.**  
   - Uji endpoint dengan `TestClient` untuk status code dan validasi response schema.
6. **Client eksternal (simeri).**  
   - Uji wrapper client dengan mock request/response agar tidak tergantung jaringan.
7. **Normalisasi & utility.**  
   - Uji fungsi di `app/core/normalization.py` dan `app/core/table_constants.py`.

### GitHub Actions (CI)
Workflow CI berada di `.github/workflows/ci.yml` dengan 2 langkah utama:
1. **Auto unit testing** — menjalankan `pytest`.
2. **Deploy via FTP** — mengirim artefak ke server FTP.

Konfigurasi FTP disimpan di variabel `env` pada file YAML:
- `FTP_HOST` (default `127.0.0.1`)
- `FTP_PORT` (default `21`)
- `FTP_USER`
- `FTP_PASSWORD`
- `FTP_TARGET_DIR` (default `samsat/api`)

## Step-by-step: Menambahkan Endpoint Baru
Contoh: menambahkan endpoint `GET /users/{user_id}`.

1. **Tambahkan fungsi use case (jika belum ada).**  
   Lokasi: `app/usecases/user_usecase.py`  
   Pastikan method `get_user(self, user_id: int)` tersedia.  

2. **Pastikan repository kontrak mendukung query.**  
   Lokasi: `app/domain/repositories/user_repository.py`  
   Tambahkan method baru jika perlu (mis. `get_by_id`).  

3. **Implementasikan repository di layer infrastructure.**  
   Lokasi: `app/infrastructure/repositories/user_repository_impl.py`  
   Implementasikan method sesuai kontrak (mis. `get_by_id`).

4. **Tambahkan/ubah schema response.**  
   Lokasi: `app/schemas/user_schema.py`  
   Gunakan `UserResponse` atau buat schema baru jika dibutuhkan.

5. **Daftarkan endpoint di router API.**  
   Lokasi: `app/interfaces/api/users.py`  
   Contoh implementasi:
   ```python
   @router.get("/{user_id}", response_model=UserResponse)
   def get_user(user_id: int, uc: UserUseCase = Depends(get_usecase)):
       user = uc.get_user(user_id)
       if not user:
           raise HTTPException(status_code=404, detail="User not found")
       return user
   ```

6. **Jalankan aplikasi dan uji endpoint.**  
   ```bash
   uvicorn app.main:app --reload
   curl http://127.0.0.1:8000/users/1
   ```

> Catatan: Untuk endpoint baru pada domain lain, ikuti pola yang sama:
> **interfaces ➜ usecases ➜ domain ➜ infrastructure ➜ schemas**.

