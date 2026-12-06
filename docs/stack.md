# Stack dan alasannya

Stack ini dipilih untuk kebutuhan aplikasi ini. Aplikasi lain di portofolio sengaja memakai pilihan berbeda.

## Ringkasan

Domain sederhana dengan banyak formulir dan tagihan. Satu proyek TypeScript dengan tipe bersama menekan jumlah bagian yang harus dirawat satu orang.

## Pilihan per lapisan

| Lapisan | Teknologi | Alasan |
|---|---|---|
| Web + API | Next.js 16 + tRPC + Drizzle (satu proyek) | Aplikasi CRUD dengan sedikit pengembang; tipe berbagi dari basis data sampai antarmuka. |
| Database | PostgreSQL 17 | Kamar, kontrak, dan tagihan relasional. |
| Tugas terjadwal | pg-boss (di PostgreSQL) | Tagihan bulanan dan pengingat tanpa Redis; infrastruktur seminimal mungkin untuk pemilik kos. |
| Mobile | React Native (Expo) | Berbagi tipe TypeScript dengan web; penghuni membayar dan melapor dari ponsel. |
| Pembayaran | Midtrans (QRIS, virtual account) | Pencocokan pembayaran otomatis. |

## Aturan perubahan

- Mengganti teknologi di atas harus disertai catatan alasan di berkas ini (apa masalahnya, apa alternatifnya, apa harga penggantiannya).
- Layanan pihak ketiga selalu lewat adaptor (lihat [integrasi.md](integrasi.md)); penggantian penyedia tidak boleh menyentuh logika bisnis.
- Versi dikunci (lockfile) dan diperbarui lewat commit tersendiri.
