# Arsitektur

```mermaid
flowchart LR
    M["Expo"] -- "REST / WebSocket" --> A["Next.js + tRPC"]
    W["Next.js"] -- "REST / WebSocket" --> A
    A --> DB[("PostgreSQL + pg-boss")]
    A --> X0["Midtrans"]
    A --> X1["WhatsApp / FCM"]
    A -- "fitur AI" --> G["Gemini API<br/>tier gratis"]
```

## Komponen

| Lapisan | Teknologi |
|---|---|
| Web + API | Next.js 16 + tRPC + Drizzle (satu proyek) |
| Database | PostgreSQL 17 |
| Tugas terjadwal | pg-boss (di PostgreSQL) |
| Mobile | React Native (Expo) |
| Pembayaran | Midtrans (QRIS, virtual account) |

## Entitas utama

Kos, Kamar, Penghuni, Kontrak, Tagihan, Pembayaran, Tiket, Pengumuman

Skema rinci dibuat pada tugas T1.1.

## Prinsip

- Satu API melayani web dan mobile; aturan bisnis hanya di server.
- Pemisahan data per organisasi atau lingkungan diterapkan di lapisan akses data, bukan di antarmuka.
- Pemanggilan AI lewat satu modul sehingga bisa dimatikan, dibatasi, dan diganti.
- Layanan pihak ketiga lewat adaptor (lihat [integrasi.md](integrasi.md)).
- Rahasia hanya di `.env`; `.env.example` berisi nama variabel tanpa nilai.
- Setiap fitur AI punya jalur tanpa AI.
