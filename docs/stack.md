# Stack dan alasannya

Stack ini dipilih untuk kebutuhan aplikasi ini. Aplikasi lain di portofolio sengaja memakai pilihan berbeda.

## Ringkasan

Domain sederhana dengan banyak formulir dan tagihan. Satu proyek TypeScript dengan tipe bersama menekan jumlah bagian yang harus dirawat satu orang.

## Pilihan per lapisan

| Lapisan | Teknologi | Alasan |
|---|---|---|
| Web + API | Next.js 16 + tRPC + Drizzle (satu proyek) | Aplikasi CRUD dengan sedikit pengembang; tipe berbagi dari basis data sampai antarmuka. |
| Antarmuka web | shadcn/ui (Tailwind CSS 4 + Radix) untuk seluruh dashboard | Permintaan pemilik 2026-12-11: komponen dasbor hanya dari shadcn. Kodenya disalin ke repositori (`web/src/components/ui/`), bukan pustaka tertutup. Halaman publik dan auth masih memakai CSS biasa. |
| Database | PostgreSQL 17 | Kamar, kontrak, dan tagihan relasional. |
| Tugas terjadwal | pg-boss (di PostgreSQL) | Tagihan bulanan dan pengingat tanpa Redis; infrastruktur seminimal mungkin untuk pemilik kos. |
| Mobile | React Native (Expo) | Berbagi tipe TypeScript dengan web; penghuni membayar dan melapor dari ponsel. |
| Pembayaran | Midtrans (QRIS, virtual account) | Pencocokan pembayaran otomatis. |

## Catatan: shadcn/ui di samping CSS lama

Masalah: pemilik ingin seluruh dashboard memakai shadcn/ui, sementara halaman publik tidak boleh berubah. Pilihan: Tailwind 4 **tanpa preflight global**; `globals.css` lama berada di `@layer legacy` dan dibatasi ke halaman tanpa kerangka dashboard; dashboard memakai reset sendiri. Harga: dua sistem gaya sampai halaman publik dan auth dimigrasikan, dan tambahan dependensi (tailwindcss, @tailwindcss/postcss, postcss, radix-ui, lucide-react, class-variance-authority, cn, sonner untuk toast). Rincian: [migrasi-shadcn.md](migrasi-shadcn.md).

## Aturan perubahan

- Mengganti teknologi di atas harus disertai catatan alasan di berkas ini (apa masalahnya, apa alternatifnya, apa harga penggantiannya).
- Layanan pihak ketiga selalu lewat adaptor (lihat [integrasi.md](integrasi.md)); penggantian penyedia tidak boleh menyentuh logika bisnis.
- Versi dikunci (lockfile) dan diperbarui lewat commit tersendiri.
