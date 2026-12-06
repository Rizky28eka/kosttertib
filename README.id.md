<div align="right">

[English](README.md) · **Bahasa Indonesia**

</div>

# KostTertib

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white) ![tRPC](https://img.shields.io/badge/tRPC-398CCB?style=flat-square&logo=trpc&logoColor=white) ![Drizzle](https://img.shields.io/badge/Drizzle-C5F74F?style=flat-square&logo=drizzle&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white) ![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat-square&logo=react&logoColor=white) ![Gemini API](https://img.shields.io/badge/Gemini_API-8E75B2?style=flat-square&logo=googlegemini&logoColor=white)

**KostTertib** — Kamar, tagihan, keluhan, dan komunikasi penghuni kos dalam satu aplikasi.

> Bolo Digital · Web dan mobile · Repositori privat, tahap rancangan

## Daftar isi

- [Masalah](#masalah)
- [Pengguna](#pengguna)
- [Fitur](#fitur)
- [Fitur AI](#fitur-ai)
- [Peran dan hak akses](#peran-dan-hak-akses)
- [Integrasi pihak ketiga](#integrasi-pihak-ketiga)
- [Arsitektur](#arsitektur)
- [Teknologi](#teknologi)
- [Memulai](#memulai)
- [Konfigurasi](#konfigurasi)
- [Peta jalan](#peta-jalan)
- [Status](#status)
- [Struktur repositori](#struktur-repositori)
- [Penulis](#penulis)

## Masalah

Pemilik kos mencatat penyewa, jatuh tempo, dan deposit di buku atau chat. Penghuni telat bayar tanpa pengingat, keluhan kerusakan tercecer di percakapan, dan kontrak serta deposit tidak jelas saat penghuni keluar.

**Mengapa relevan sekarang.** Kos adalah usaha mikro paling umum di sekitar kampus dan kawasan kerja, dan pemiliknya jarang punya alat selain chat.

## Pengguna

| Peran | Yang dilakukan |
|---|---|
| Pemilik | melihat okupansi, pendapatan, dan tunggakan |
| Pengelola kos | mengatur kamar, tagihan, dan keluhan |
| Teknisi/perawat | menangani tiket perbaikan |
| Penghuni | membayar, melapor, dan membaca pengumuman |

## Fitur

**Inti**

- Kamar, tipe, harga, fasilitas, dan status (kosong, terisi, perbaikan)
- Penghuni, kontrak, dan deposit
- Tagihan bulanan otomatis (sewa, listrik, air, internet)
- Pembayaran dengan bukti dan pencocokan otomatis
- Tiket keluhan dan perawatan dengan status
- Pengumuman dan aturan kos

**Profesional**

- Beberapa properti dan lantai dengan denah kamar
- Kontrak digital dengan tanda tangan dan perpanjangan otomatis
- Aturan denda dan keringanan yang dapat diatur, dengan persetujuan
- Pembacaan meter listrik dan air per kamar untuk tagihan variabel
- Pencatatan pengeluaran dan laba per kamar
- Serah terima kamar dengan daftar periksa dan foto (masuk dan keluar)
- Daftar tunggu dan pemesanan kamar dengan uang muka

**Kekinian**

- Pembayaran QRIS dan virtual account dengan pencocokan otomatis
- Chat penghuni terpandu dan pengumuman terjadwal lewat WhatsApp
- Halaman publik kamar kosong yang dapat dibagikan

**Di setiap aplikasi:** onboarding dengan data demo, PWA yang dapat dipasang, pusat notifikasi, pencarian global dan palet perintah, impor dan ekspor, audit trail yang terbaca, UI dua bahasa dengan tema terang dan gelap, API publik dan webhook, paket langganan, hak data pengguna menurut UU PDP, dan halaman status. Tingkat dan rincian: [docs/fitur.md](docs/fitur.md).

## Fitur AI

- **Draf pesan penagihan.** Pesan pengingat yang sopan dan sesuai riwayat pembayaran, disetujui pengelola sebelum dikirim.
- **Klasifikasi keluhan.** Kategori dan urgensi tiket dari teks bebas dan foto (misalnya bocor atau listrik).
- **Ringkasan bulanan.** Ringkasan okupansi, tunggakan, dan keluhan berulang untuk pemilik.

**Batas.** AI tidak memutuskan denda, pengusiran, atau perubahan tagihan. Semua keputusan terhadap penghuni diambil pengelola.

Fitur AI hanya memakai **tier gratis** Gemini API. Lihat [docs/ai.md](docs/ai.md) untuk batas, jalur cadangan, dan privasi data.

## Web dan mobile

Stack dipilih menurut kebutuhan aplikasi ini, bukan diseragamkan. Aplikasi memiliki web **dan** aplikasi mobile (React Native (Expo)) di atas API yang sama.

**Mengapa stack ini.** Domain sederhana dengan banyak formulir dan tagihan. Satu proyek TypeScript dengan tipe bersama menekan jumlah bagian yang harus dirawat satu orang.

**Fokus mobile**

- Penghuni melihat tagihan dan membayar QRIS
- Ajukan tiket keluhan dengan foto
- Pengelola menandai tiket selesai dari lokasi

**Luring.** Tagihan terakhir dan kontrak tersimpan; tiket baru mengantre bila sinyal hilang.

Alasan tiap lapisan: [docs/stack.md](docs/stack.md). Rincian mobile: [docs/mobile.md](docs/mobile.md). Rencana pengerjaan: [docs/implementasi.md](docs/implementasi.md).

## Peran dan hak akses

Kontrol akses berbasis peran dengan 5 peran: server memeriksa peran di setiap permintaan, dan tiap peran hanya melihat datanya sendiri.

| Peran | Wewenang |
|---|---|
| Pemilik | semua kos dan laporan |
| Pengelola | kamar, tagihan, dan tiket |
| Teknisi | tiket perbaikan yang ditugaskan |
| Penghuni | tagihan, tiket, dan kontrak sendiri |
| Calon penghuni | melihat kamar kosong dan memesan |

Matriks izin lengkap ada di [docs/peran.md](docs/peran.md).

## Integrasi pihak ketiga

Setiap integrasi berada di balik adaptor, memakai sandbox atau tier gratis saat pengembangan, dan bisa dimatikan lewat konfigurasi.

| Layanan | Fungsi |
|---|---|
| WhatsApp Business Cloud API | Pengiriman pengingat dan notifikasi ke pelanggan |
| Midtrans (sandbox) | Pembayaran online: QRIS, transfer virtual account, e-wallet |
| Xendit (sandbox) | Alternatif pembayaran dan pencairan |
| SMTP / Resend | Email verifikasi, reset kata sandi, dan laporan |
| Cloudflare R2 / S3 | Penyimpanan foto dan dokumen privat dengan tautan bertanda tangan |
| Firebase Cloud Messaging | Notifikasi push ke aplikasi mobile |

Rincian dan penanganan kegagalan: [docs/integrasi.md](docs/integrasi.md).

## Arsitektur

```mermaid
flowchart LR
    M["Expo"] -- "REST / WebSocket" --> A["Next.js + tRPC"]
    W["Next.js"] -- "REST / WebSocket" --> A
    A --> DB[("PostgreSQL + pg-boss")]
    A --> X0["Midtrans"]
    A --> X1["WhatsApp / FCM"]
    A -- "fitur AI" --> G["Gemini API<br/>tier gratis"]
```

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Web + API | Next.js 16 + tRPC + Drizzle (satu proyek) |
| Database | PostgreSQL 17 |
| Tugas terjadwal | pg-boss (di PostgreSQL) |
| Mobile | React Native (Expo) |
| Pembayaran | Midtrans (QRIS, virtual account) |
| AI | Google Gemini API (tier gratis) |

## Memulai

Butuh Node 22+, pnpm, dan PostgreSQL lokal (tanpa Docker). Diuji dengan PostgreSQL 16 di lokal; CI memakai 17.

```bash
createdb kosttertib_dev && createdb kosttertib_test
cp .env.example .env            # isi DATABASE_URL dan AUTH_SECRET (openssl rand -hex 32)
pnpm install
pnpm --filter @kosttertib/web db:migrate
pnpm --filter @kosttertib/web db:seed   # data demo fiktif
pnpm dev                                # web + API di http://localhost:3000
pnpm --filter @kosttertib/web worker    # tagihan bulanan terjadwal (pg-boss)
pnpm check && pnpm test && pnpm build   # lint/format/tipe, tes, build web
```

Akun demo setelah seed (kata sandi `SEED_PASSWORD`, bawaan `demo12345`; hanya data demo lokal): `pemilik@`, `pengelola@`, `teknisi@`, `penghuni1@`, `penghuni2@`, `calon@demo.kosttertib.test`.

Mobile: `cd mobile && EXPO_PUBLIC_API_URL=http://<IP-LAN-Anda>:3000 npx expo start`.

## Konfigurasi

| Variabel | Fungsi |
|---|---|
| `DATABASE_URL` | PostgreSQL |
| `MIDTRANS_SERVER_KEY` | Kunci server sandbox |
| `AUTH_SECRET` | Kunci penanda tangan sesi/token |
| `GEMINI_API_KEY` | Kunci Google AI Studio (tier gratis) |
| `GEMINI_MODEL` | Nama model |
| `AI_ENABLED` | Isi `false` untuk berjalan tanpa panggilan AI |

## Peta jalan

Rencana dibagi menjadi tonggak; tiap tonggak berakhir dengan sesuatu yang bisa dipakai dan diuji. Lihat [docs/roadmap.md](docs/roadmap.md).

## Status

**Inti MVP terimplementasi (fase 0-2 di [docs/implementasi.md](docs/implementasi.md)), sebagian terverifikasi.**

Terbukti oleh tes yang bisa diulang (`pnpm test`: shared 5, web 179, mobile 28; `pnpm check`, `pnpm build`, dan `npx tsc --noEmit` mobile lolos di lokal):

- Validasi konfigurasi, skema dan migrasi (naik, turun penuh, naik lagi), log audit append-only oleh pemicu basis data.
- Autentikasi: masuk, rotasi refresh token, kedaluwarsa, kunci setelah 5 kali gagal, ubah dan atur ulang kata sandi.
- RBAC: tiap sel matriks izin (20 aksi x 5 peran) satu tes; penghuni hanya data sendiri, teknisi hanya tiket yang ditugaskan, calon penghuni hanya kamar kosong, organisasi terisolasi.
- Kamar, penghuni, kontrak dan deposit, tagihan bulanan (tepat sekali per kamar per bulan walau job berjalan dua kali atau bersamaan), pembayaran manual dengan bukti dan konfirmasi, tiket, pengumuman.
- Logika sesi mobile (pulih setelah dibuka lagi, rotasi token, keluar) dan logika tema; alur peluncuran (splash, perkenalan sekali, masuk, beranda), layar masuk/daftar/perkenalan (tes komponen dengan perender tiruan), kekuatan kata sandi, dan kontras aksen.

Ditambahkan setelah MVP (hanya API dan tes, belum ada layar web atau mobile): denda keterlambatan dengan keringanan yang disetujui pemilik, tagihan listrik/air berbasis meter, pengeluaran dan laba per kamar, serta adaptor integrasi dengan tiruan dan saklar mati (pengingat WhatsApp, webhook QRIS Midtrans dengan verifikasi tanda tangan dan idempoten). Panggilan nyata ke WhatsApp/Midtrans belum pernah dilakukan.

Belum selesai atau belum terverifikasi:

- Halaman web ada tetapi belum diuji lewat browser (Playwright); yang diuji hanya lapisan HTTP/API. Antarmuka hanya diuji asap: server menyala, halaman masuk tampil, rute terlindungi mengalihkan.
- Layar mobile (tagihan, buat tiket dengan foto) lolos pemeriksaan tipe dan dibundel Metro (`expo export`), tetapi **belum dijalankan** di simulator atau perangkat; layar baru splash, perkenalan, dan masuk/daftar (T3.1a/b) punya tes komponen dan alur, tetapi **belum dijalankan** di simulator atau perangkat. Layar masuk kode kamar dan OTP ada tetapi belum tersambung ke server. Bayar QRIS, luring, dan notifikasi push belum ada.
- Belum ada kontrak OpenAPI (T1.5): klien berbagi tipe dari router tRPC (pertanyaan terbuka di rencana).
- Alur CI sudah ditulis; lihat rencana untuk status pengamatan jalannya.
- Belum ada integrasi nyata (Midtrans, WhatsApp, email, penyimpanan objek, AI); unggahan di disk lokal. "Pencocokan otomatis" pembayaran baru menandai nominal sama dengan sisa tagihan; pengelola tetap mengonfirmasi.
- Jadwal job bulanan terdaftar di pg-boss tetapi belum teramati berjalan pada tanggal 1.

## Struktur repositori

```text
.
├── web/        Next.js + tRPC: web dan server
├── mobile/     Expo: aplikasi penghuni dan pengelola
├── packages/shared/ Tipe dan validasi bersama
├── docs/       Dokumen
└── .env.example
```

Rincian lebih lanjut: [Masalah](docs/masalah.md) · [Fitur](docs/fitur.md) · [Arsitektur](docs/arsitektur.md) · [AI](docs/ai.md) · [Peta jalan](docs/roadmap.md)

## Penulis

**Rizky Eka Haryadi**  
[GitHub](https://github.com/Rizky28eka) · [LinkedIn](https://www.linkedin.com/in/rizky28eka/) · [Portfolio](https://heyeka.io)
