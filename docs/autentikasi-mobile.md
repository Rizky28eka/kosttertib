# Autentikasi dan pengenalan di aplikasi mobile

Standar alur dari splash sampai masuk untuk **KostTertib**. Alurnya sama di semua aplikasi Bolo, tetapi warna, ilustrasi, dan teksnya khas tiap aplikasi supaya tidak terasa seragam atau membosankan.

> Status: rancangan. Belum ada yang dibangun kecuali tertulis lain di [implementasi.md](implementasi.md). Pola tata letak terinspirasi referensi desain autentikasi modern; ilustrasi dan maskot harus dibuat sendiri atau berlisensi, bukan disalin.

## Alur layar

1. **Splash.** Logo di atas latar identitas aplikasi, tampil singkat (maksimal sekitar 1,5 detik, selama sesi dan konfigurasi dimuat). Transisi halus ke layar berikutnya. Mendukung terang dan gelap, tanpa kedipan putih.
2. **Perkenalan (onboarding).** 3 slide dengan ilustrasi, judul pendek, dan satu kalimat. Indikator halaman, tombol **Lewati**, dan tombol akhir **Mulai** (boleh bergaya geser). Hanya tampil pada pembukaan pertama; bisa dibuka lagi dari Pengaturan.
3. **Masuk / Daftar.** Satu layar dengan dua tab atau tautan silih ganti. Detail di bawah.
4. **Verifikasi OTP** (bila dipakai): 4 atau 6 kotak, keypad angka, hitung mundur, **Kirim ulang** dengan jeda, tempel kode otomatis.
5. **Lupa dan ubah kata sandi** (bila dipakai): minta tautan atau kode, atur ulang, ubah di Pengaturan dengan kata sandi lama.
6. **Biometrik** (opsional): tawarkan setelah masuk pertama; selalu ada jalan keluar ke kata sandi.

## Layar masuk dan daftar

- Bidang jelas berlabel, ikon kecil, fokus terlihat; tombol tampil nonaktif sampai isian sah.
- Tampilkan/sembunyikan kata sandi; pada **Daftar**, indikator kekuatan kata sandi dan persetujuan Syarat dan Kebijakan Privasi (kotak centang, belum tercentang secara bawaan).
- Masuk sosial (Google, Apple) hanya bila aplikasi memang memakainya; di iOS, bila ada Google maka sediakan Apple. Pemisah "atau" dan tombol berukuran sama.
- "Ingat saya" hanya memperpanjang sesi lewat token segar; tidak pernah menyimpan kata sandi.
- Galat spesifik tanpa membocorkan apakah akun ada ("Email atau kata sandi salah"), batas percobaan dengan pesan jelas.
- Jangan mengirim data pribadi ke layanan AI di layar mana pun.

## Identitas KostTertib

| Hal | Isi |
|---|---|
| Suasana | rapi, segar, hunian |
| Warna aksen | `#0CA678` (periksa kontras teks di atasnya minimal 4,5:1; sesuaikan bila kurang) |
| Latar gelap | `#0B1A16` |
| Slide 1 | Tagihan kamar tanpa repot |
| Slide 2 | Ajukan keluhan dengan foto |
| Slide 3 | Pengumuman langsung dari pengelola |
| Metode masuk | Penghuni masuk lewat tautan undangan atau kode kamar; pengelola dengan email + kata sandi. |

Ilustrasi: satu set grafis vektor sederhana (SVG atau Lottie ringan) bertema aplikasi, dibuat sendiri; satu ilustrasi per slide, ditambah satu untuk layar masuk.

## Aturan teknis

- Token di penyimpanan aman perangkat (Keychain/Keystore); sesi dipulihkan saat dibuka kembali tanpa menampilkan layar masuk sekilas (splash menunggu pemulihan sesi).
- Autentikasi, OTP, batas percobaan, dan 2FA dijalankan di server; klien hanya menampilkan. Lihat [peran.md](peran.md).
- Teks di berkas terjemahan, bukan di dalam kode.
- Aksesibilitas: sentuh minimal 44 pt, label pembaca layar, urutan fokus, dukungan ukuran teks besar, kurangi animasi bila pengguna memintanya.
- Layar pertama setelah masuk menyesuaikan peran; peran tanpa akses mobile ditolak dengan pesan jelas.
- Berjalan baik di layar kecil dan saat papan ketik tampil (isian tidak tertutup).
- Tes: komponen tiap layar (kosong, memuat, galat, sah), satu uji alur splash-perkenalan-masuk-beranda, dan uji bahwa perkenalan hanya muncul sekali.
