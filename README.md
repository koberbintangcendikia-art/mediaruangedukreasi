# Media Ruang Edu Kreasi — Starter v1.0

Portal berita statis tahap awal untuk Netlify, dengan rancangan backend Google Apps Script.

## Isi paket
- `index.html` — homepage portal berita.
- `assets/css/style.css` — desain responsif navy, putih, dan emas.
- `assets/js/app.js` — navigasi mobile dan filter kategori contoh.
- `netlify.toml` — konfigurasi publikasi Netlify.
- `gas/Code.gs` — backend awal Apps Script dan pembuat struktur Sheets.

## Deploy awal ke Netlify
1. Unggah seluruh isi folder proyek ke repository GitHub `media-ruang-edu-kreasi`.
2. Pastikan `index.html` berada di root repository, bukan di dalam folder bertingkat.
3. Di Netlify pilih Add new site / Import an existing project.
4. Hubungkan repository GitHub tersebut.
5. Build command kosong; publish directory `.`.
6. Deploy. Netlify akan memberikan alamat `*.netlify.app`.

## Catatan penting
- Homepage saat ini memakai konten contoh dan foto eksternal Unsplash. Ganti dengan foto yang dimiliki atau diizinkan penggunaannya sebelum publikasi.
- Integrasi API belum aktif. `API_URL` masih kosong sampai Apps Script dan database selesai disiapkan.
- Jangan membuka dashboard redaksi ke publik sebelum autentikasi dan otorisasi server-side diterapkan.
- Jangan pernah menyimpan password dalam bentuk teks biasa di Google Sheets.
- Backend Apps Script pada `gas/Code.gs` masih fondasi awal, bukan sistem login produksi.
- Saat menghubungkan API, gunakan data yang sudah disanitasi dan batasi data publik hanya untuk artikel berstatus `Terbit`.
- Update website Media Ruang Edu Kreasi
