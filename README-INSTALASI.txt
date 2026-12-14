MEDIA RUANG EDU KREASI — ADMIN PACKAGE

Isi paket:
- admin.html
- assets/css/admin.css
- assets/js/admin.js
- netlify/functions/admin-auth.js

Pemasangan:
1. Ekstrak ZIP ke folder root repository Netlify yang sama.
2. File admin.html, assets/css/admin.css, assets/js/admin.js, dan netlify/functions/admin-auth.js akan ditempatkan pada jalur yang sesuai.
3. Pastikan file utama index.html dan aset situs publik yang sudah ada tetap dipertahankan.
4. Commit/push ke GitHub dan tunggu Netlify selesai deploy.
5. Buka /admin.html.

Backend:
- Proxy Netlify mengarah ke deployment Apps Script aktif yang telah dipakai pada proyek ini.
- Action login, verify, logout, dashboard, dan uploadImage diteruskan ke Apps Script.
- Apps Script harus tetap memiliki fungsi login, verifikasi sesi, statistik dashboard, dan uploadImage yang sebelumnya dibuat.
- Gambar yang diunggah dibuat dapat diakses dengan tautan publik; jangan unggah dokumen privat.

BATASAN YANG HARUS DIKETAHUI:
Editor, navigasi, statistik, dan upload gambar disediakan.
Penyimpanan/penerbitan artikel, daftar artikel aktual, CRUD kategori/unit/pengguna, serta log aktivitas belum dapat bekerja sampai action CRUD terkait ditambahkan ke Apps Script. Paket ini tidak mengklaim fitur tersebut sudah aktif.
