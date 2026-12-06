# Integrasi pihak ketiga

## Prinsip

- **Adaptor.** Setiap layanan dipanggil lewat satu antarmuka internal, sehingga penyedia bisa diganti tanpa mengubah logika bisnis.
- **Sandbox dan tier gratis.** Pengembangan memakai sandbox atau tier gratis; tidak ada kunci produksi di repositori.
- **Bisa dimatikan.** Setiap integrasi punya saklar konfigurasi, dan aplikasi inti tetap berfungsi bila layanan mati.
- **Kegagalan dianggap biasa.** Panggilan memakai batas waktu, percobaan ulang dengan jeda bertambah, dan antrean agar tidak hilang; kegagalan tercatat dan terlihat admin.
- **Webhook diverifikasi.** Tanda tangan diperiksa dan setiap kejadian diproses sekali (kunci idempoten).
- **Data minimum.** Hanya data yang dibutuhkan yang dikirim; data pribadi tidak dikirim ke layanan AI.
- **Kepatuhan.** Pemakaian layanan pihak ketiga mengikuti syarat layanan masing-masing.

## Daftar

| Layanan | Fungsi |
|---|---|
| WhatsApp Business Cloud API | Pengiriman pengingat dan notifikasi ke pelanggan |
| Midtrans (sandbox) | Pembayaran online: QRIS, transfer virtual account, e-wallet |
| Xendit (sandbox) | Alternatif pembayaran dan pencairan |
| SMTP / Resend | Email verifikasi, reset kata sandi, dan laporan |
| Cloudflare R2 / S3 | Penyimpanan foto dan dokumen privat dengan tautan bertanda tangan |
| Firebase Cloud Messaging | Notifikasi push ke aplikasi mobile |

## Konfigurasi

Kunci dan rahasia hanya di `.env` (lihat `.env.example`). Nama variabel ditambahkan per integrasi saat diimplementasikan.
