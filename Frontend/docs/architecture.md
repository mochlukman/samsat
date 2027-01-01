# Ringkasan Arsitektur

Dokumen ini mengacu ke `docs/todo-frontend.md` dan `docs/todo-backend.md` sebagai
sumber utama untuk daftar route dan endpoint.

## Alur entry & routing

- Entry aplikasi dimulai dari `src/main.tsx` yang mengimpor `src/app/main.tsx`.
- Di `src/app/main.tsx` aplikasi di-mount ke DOM melalui `createRoot` dan `RouterProvider`.
- `src/app/router/index.tsx` menyusun `createBrowserRouter` untuk layout landing/login
  dan modul utama dengan prefix route `/homepage`, `/setup`, `/kendaraan`,
  `/transaksi`, `/setoran`, dan `/laporan`.

## Pembagian layer

- `presentation/*`: UI layer (layouts, pages, components, dan mapper UI).
- `domain/*`: aturan bisnis dan model inti.
- `data/*`: akses data (services, data sources, repository implementations, adapter API).
- `shared/*`: utilitas bersama, helper, constants, dan komponen umum lintas layer.
- `assets/*`: aset statis seperti gambar, ikon, dan file pendukung UI.

## Konfigurasi menu & endpoint

- Mapping endpoint backend ditetapkan di `src/app/config/menuEndpoints.ts` (lihat
  ringkasan di `docs/todo-backend.md`).
- Rute UI dan status halaman mengikuti checklist di `docs/todo-frontend.md`.
