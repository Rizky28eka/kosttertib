# Aplikasi mobile

Platform: **React Native (Expo)**.

## Fokus

- Penghuni melihat tagihan dan membayar QRIS
- Ajukan tiket keluhan dengan foto
- Pengelola menandai tiket selesai dari lokasi

## Peran yang memakai mobile

- Pemilik: semua kos dan laporan
- Pengelola: kamar, tagihan, dan tiket
- Teknisi: tiket perbaikan yang ditugaskan
- Penghuni: tagihan, tiket, dan kontrak sendiri
- Calon penghuni: melihat kamar kosong dan memesan

Tampilan menyesuaikan peran: menu dan aksi yang tidak diizinkan tidak ditampilkan, dan server tetap menolaknya (lihat [peran.md](peran.md)).

## Luring

Tagihan terakhir dan kontrak tersimpan; tiket baru mengantre bila sinyal hilang.

## Standar yang berlaku

- Satu API untuk web dan mobile; tidak ada logika bisnis yang hanya ada di klien.
- Tema terang, gelap, atau ikut perangkat, dipilih di Pengaturan, dan tersimpan.
- Token disimpan di penyimpanan aman perangkat (Keychain atau Keystore), bukan di penyimpanan biasa.
- Notifikasi push meminta izin pada saat relevan, bukan saat pertama dibuka.
- Teks antarmuka berbahasa Indonesia; teks dipisahkan dari kode agar bisa diterjemahkan.
- Akses: ukuran sentuh minimal 44 pt, kontras cukup, dan label untuk pembaca layar.
- Versi minimum OS dan perangkat uji ditulis di README saat rilis pertama.
- Splash, perkenalan, dan alur masuk mengikuti [autentikasi-mobile.md](autentikasi-mobile.md).
