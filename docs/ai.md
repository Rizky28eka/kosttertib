# Fitur AI

AI di aplikasi ini adalah penunjang, bukan pengambil keputusan.

## Fitur

### Draf pesan penagihan

Pesan pengingat yang sopan dan sesuai riwayat pembayaran, disetujui pengelola sebelum dikirim.

### Klasifikasi keluhan

Kategori dan urgensi tiket dari teks bebas dan foto (misalnya bocor atau listrik).

### Ringkasan bulanan

Ringkasan okupansi, tunggakan, dan keluhan berulang untuk pemilik.

## Batas

AI tidak memutuskan denda, pengusiran, atau perubahan tagihan. Semua keputusan terhadap penghuni diambil pengelola.

## Batas tier gratis dan privasi data

- **Kuota terbatas.** Tier gratis Gemini punya batas permintaan per menit dan per hari. Aplikasi harus tetap berfungsi tanpa AI: setiap fitur AI punya jalur cadangan (isian manual) dan `AI_ENABLED=false` mematikan semuanya.
- **Hemat panggilan.** Hasil AI di-cache, permintaan dikelompokkan bila memungkinkan, dan ada batas per pengguna.
- **Data tidak bersifat rahasia pada tier gratis.** Isi permintaan pada tier gratis dapat dipakai Google untuk memperbaiki produknya. Karena itu data pribadi (nama, nomor telepon, alamat, nomor identitas) tidak dikirim ke model; data disamarkan atau diringkas terlebih dahulu. Untuk pemakaian sungguhan dengan data sensitif, pindah ke tier berbayar atau model yang dijalankan sendiri.
- **Keluaran model bukan fakta.** Keluaran divalidasi (skema JSON) dan ditampilkan sebagai saran atau draf.

## Pengujian fitur AI

- Keluaran divalidasi dengan skema; keluaran yang tidak valid diperlakukan sebagai gagal dan jatuh ke jalur cadangan.
- Kumpulan contoh uji berisi kasus normal, kasus tepi, dan kasus yang seharusnya ditolak.
- Pengujian otomatis memakai penyedia tiruan, bukan panggilan nyata, agar tidak menghabiskan kuota.
