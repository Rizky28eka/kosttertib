<div align="right">

[English](README.md) · **Bahasa Indonesia**

</div>

# KostTertib

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white) ![tRPC](https://img.shields.io/badge/tRPC-398CCB?style=flat-square&logo=trpc&logoColor=white) ![Drizzle](https://img.shields.io/badge/Drizzle-C5F74F?style=flat-square&logo=drizzle&logoColor=black) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white) ![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat-square&logo=react&logoColor=white) [![CI](https://github.com/Rizky28eka/kosttertib/actions/workflows/ci.yml/badge.svg)](https://github.com/Rizky28eka/kosttertib/actions/workflows/ci.yml)

**KostTertib** adalah aplikasi manajemen kos untuk pemilik dan pengelola: kamar, penghuni, kontrak, tagihan, pembayaran, dan keluhan dalam satu tempat.

> Bolo Digital · Web online untuk **uji coba** · Aplikasi mobile belum dirilis

![Aplikasi penghuni KostTertib di ponsel](docs/images/mockup.jpg)

*Mockup ponsel oleh [Mockuuups Studio](https://mockuuups.studio).*

## Tautan

| | |
|---|---|
| Aplikasi | https://kosttertib.hellobolo.id |
| Daftar kos | https://kosttertib.hellobolo.id/register |
| Status layanan | https://kosttertib.hellobolo.id/status |
| Rencana dan progres | [docs/implementasi.md](docs/implementasi.md) |
| Deployment | [deploy/README.md](deploy/README.md) |
| Keamanan | [docs/keamanan.md](docs/keamanan.md) |

## Tersedia di web

- Kamar, beberapa properti, dan denah per lantai
- Penghuni, kontrak, deposit, dan kontrak digital dengan perpanjangan otomatis
- Tagihan bulanan otomatis, meter listrik dan air, denda dan keringanan
- Pembayaran dengan unggah bukti dan konfirmasi pengelola
- Pengeluaran dan laba per kamar
- Tiket keluhan berfoto, pengumuman, dan aturan kos
- Serah terima kamar masuk dan keluar dengan potongan deposit
- Pemesanan kamar dengan uang muka, daftar tunggu, dan halaman publik kamar kosong
- Lima peran akses dan log audit
- Unduh dan hapus data pribadi
- Atur ulang kata sandi lewat email (aktif bila SMTP dikonfigurasi)

## Tangkapan layar

Diambil dari aplikasi web sungguhan dengan database lokal berisi data demo fiktif (Kos Melati Demo).

| Masuk | Ringkasan | Kamar |
|---|---|---|
| ![Masuk](docs/screenshots/00-masuk.jpg) | ![Ringkasan](docs/screenshots/01-dasbor.jpg) | ![Kamar](docs/screenshots/02-kamar.jpg) |

| Penghuni | Tagihan | Pembayaran |
|---|---|---|
| ![Penghuni](docs/screenshots/03-penghuni.jpg) | ![Tagihan](docs/screenshots/04-tagihan.jpg) | ![Pembayaran](docs/screenshots/05-pembayaran.jpg) |

| Keuangan | Tiket keluhan | Kontrak |
|---|---|---|
| ![Keuangan](docs/screenshots/06-keuangan.jpg) | ![Tiket keluhan](docs/screenshots/07-keluhan.jpg) | ![Kontrak](docs/screenshots/08-kontrak.jpg) |

| Meter utilitas | Halaman publik kamar kosong | |
|---|---|---|
| ![Meter utilitas](docs/screenshots/09-meter.jpg) | ![Halaman publik](docs/screenshots/10-halaman-publik.jpg) | |

## Tangkapan layar aplikasi mobile

Aplikasi penghuni (Expo, React Native), dijalankan di iOS Simulator terhadap server lokal berisi data demo fiktif. Aplikasinya **belum dirilis**.

| Masuk | Beranda | Tagihan |
|---|---|---|
| ![Masuk](docs/images/m-sign-in.jpg) | ![Beranda](docs/images/m-home.jpg) | ![Tagihan](docs/images/m-invoices.jpg) |

| Keluhan | Beranda, tema gelap | Notifikasi, tema gelap |
|---|---|---|
| ![Keluhan](docs/images/m-tickets.jpg) | ![Beranda, tema gelap](docs/images/m-home-dark.jpg) | ![Notifikasi, tema gelap](docs/images/m-notifications-dark.jpg) |

## Belum tersedia

- Pembayaran QRIS/virtual account, WhatsApp, notifikasi push, dan fitur AI
- Pusat notifikasi, pencarian global, impor/ekspor, API publik, paket langganan, dua bahasa
- Verifikasi email saat mendaftar; masuk dengan Google/Apple di perangkat
- Penyimpanan berkas di layanan objek
- Aplikasi mobile belum dirilis dan fitur terbaru belum punya layarnya
- Templat kontrak **belum ditinjau ahli hukum** dan bukan tanda tangan elektronik tersertifikasi

## Pengujian

`pnpm test`: web 397, mobile 30, shared 5 (2026-12-08). CI menjalankan lint, format, tipe, tes, dan build. Alur utama web juga dicoba dengan browser headless secara manual; skrip itu belum menjadi bagian CI.

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Web + API | Next.js 16, tRPC, Drizzle |
| Basis data | PostgreSQL |
| Tugas terjadwal | pg-boss |
| Mobile | React Native (Expo) |

## Menjalankan lokal

Butuh Node 22+, pnpm, dan PostgreSQL lokal.

```bash
createdb kosttertib_dev && createdb kosttertib_test
cp .env.example .env            # isi DATABASE_URL dan AUTH_SECRET (openssl rand -hex 32)
pnpm install
pnpm --filter @kosttertib/web db:migrate
pnpm --filter @kosttertib/web db:seed   # data demo fiktif, hanya lokal
pnpm dev                                # http://localhost:3000
pnpm --filter @kosttertib/web worker    # tugas terjadwal
pnpm check && pnpm test && pnpm build
```

## Konfigurasi

Daftar lengkap di [.env.example](.env.example) dan [deploy/env.production.example](deploy/env.production.example).

| Variabel | Fungsi |
|---|---|
| `DATABASE_URL`, `AUTH_SECRET` | Wajib |
| `UPLOAD_DIR` | Folder unggahan |
| `SMTP_*`, `MAIL_FROM`, `APP_URL` | Email atur ulang kata sandi |
| `MIDTRANS_*`, `WHATSAPP_*` | Integrasi sandbox, mati secara bawaan |

## Struktur repositori

```text
.
├── web/             Next.js + tRPC: web dan server
├── mobile/          Expo: aplikasi penghuni
├── packages/shared/ Tipe, validasi, dan matriks izin
├── deploy/          Rilis, cadangan, pemulihan, pemantauan
├── docs/            Dokumen
└── .env.example
```

Rincian: [Masalah](docs/masalah.md) · [Fitur](docs/fitur.md) · [Peran](docs/peran.md) · [Arsitektur](docs/arsitektur.md) · [Peta jalan](docs/roadmap.md)

## Penulis

**Rizky Eka Haryadi**  
[GitHub](https://github.com/Rizky28eka) · [LinkedIn](https://www.linkedin.com/in/rizky28eka/) · [Portfolio](https://heyeka.io)
