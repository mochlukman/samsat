# Perbandingan project React (Backup/src vs src)

Dokumen ini membandingkan dua project React (Vite) yang berada di folder `Backup/src` dan `src`, mencakup struktur/arsitektur, daftar menu, dan routing.

## Ringkasan singkat (tabel perbandingan)
| Aspek | Backup/src | src | Perbedaan | 
| --- | --- | --- | --- |
| Fokus arsitektur | TypeScript berlapis (app/domain/presentation/shared) dengan React Router. | TypeScript berlapis **dan** UI monolitik di `App.jsx` (tanpa React Router). | `src` memiliki **dua pola arsitektur** sekaligus; `Backup/src` hanya satu. |
| Entry utama | `main.tsx` → `app/main.tsx` → `RouterProvider`. | `index.html` menunjuk `main.jsx` → `App.jsx` (tanpa router). | Entry Vite di `src` **mem-bypass** routing TypeScript. |

## Struktur & arsitektur proyek (tabel)
| Aspek | Backup/src | src | Perbedaan |
| --- | --- | --- | --- |
| Struktur folder inti | `app/`, `domain/`, `data/`, `presentation/`, `shared/`, `assets/` | Sama seperti Backup/src **plus** `App.jsx` dan `main.jsx` | `src` menambahkan layer JavaScript monolitik. |
| Entry TypeScript | `main.tsx` mengimpor `./app/main` | `main.tsx` juga ada dan identik | Sama di TypeScript layer. |
| Entry JavaScript | Tidak ada | `main.jsx` merender `App.jsx` | Hanya `src` yang memiliki entry JS terpisah. |
| Router | `app/router/index.tsx` dipakai oleh `app/main.tsx` | Router ada, tetapi entry default Vite tidak memakainya | Router aktif di Backup; berpotensi tidak aktif di `src`. |

## Daftar menu (tabel)
| Aspek | Backup/src | src | Perbedaan |
| --- | --- | --- | --- |
| Sumber menu utama | `menuConfig` di `Backup/src/App.tsx` | Ada `menuConfig` di `src/App.tsx` **dan** `MENU_STRUCTURE` di `src/App.jsx` | `src` punya **dua sumber menu**; Backup hanya satu. |
| Menu `menuConfig` | Dashboard, Analytics, Projects, Teams, Reports (Sales, Performance), Settings (Profile, Billing) | Sama persis | Tidak ada perbedaan di menuConfig. |
| Menu `MENU_STRUCTURE` | Tidak ada | Homepage (Dashboard), Modul Setup, Modul Kendaraan, Modul Transaksi, Modul Setoran, Modul Laporan + item turunannya | Hanya `src` yang memiliki menu monolitik tambahan. |

## Routing (tabel)
| Aspek | Backup/src | src | Perbedaan |
| --- | --- | --- | --- |
| Router utama | `Backup/src/app/router/index.tsx` | `src/app/router/index.tsx` (identik) | Definisi router sama. |
| Rute statis | `/` (Landing), `/login` | Sama | Tidak ada perbedaan. |
| Rute menu dinamis | `/dashboard`, `/analytics`, `/projects`, `/teams`, `/reports`, `/reports/sales`, `/reports/performance`, `/settings`, `/settings/profile`, `/settings/billing` | Sama | Tidak ada perbedaan pada definisi. |
| Penggunaan router | Digunakan oleh entry utama | Tidak dipakai oleh entry default (`main.jsx`) | Perilaku runtime berbeda karena entry default. |

## Kesimpulan perbandingan (tabel)
| Aspek | Backup/src | src | Perbedaan |
| --- | --- | --- | --- |
| Konsistensi arsitektur | Konsisten di TypeScript + router | Dual-stack (TypeScript berlapis + UI monolitik) | `src` memiliki duplikasi UI dan entry. |
| Potensi divergensi | Rendah | Tinggi | `src` bisa menghasilkan perilaku berbeda tergantung entry yang dipakai. |
