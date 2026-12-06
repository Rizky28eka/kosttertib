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

Belum ada yang bisa dijalankan. Perintah pemasangan akan ditambahkan di sini setelah tonggak 1 di [peta jalan](docs/roadmap.md) selesai.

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

**Baru rancangan.** Repositori ini berisi rumusan masalah, cakupan, arsitektur, dan susunan folder. Belum ada kode aplikasi, jadi belum ada yang bisa dijalankan. Implementasi mengikuti [peta jalan](docs/roadmap.md).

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
