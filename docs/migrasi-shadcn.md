# Migrasi dashboard ke shadcn/ui

Cakupan: semua halaman di `web/src/app/(app)/` beserta kerangka dan komponen klien yang dipakainya (`FloorPlan`, `HandoverForm`, `CopyButton`). Halaman publik (`/`, `/status`, `/k/[slug]`) dan halaman auth tidak dimigrasikan; auth didesain ulang dengan CSS lama.

## Sistem desain

- Komponen shadcn di `web/src/components/ui/`; pola bersama di `web/src/components/app/` (`PageHeader`, `Field`, `FormDialog`, `ConfirmForm`, `StatusBadge`, `EmptyState`, `ErrorNotice`, `LinkTabs`, `UserMenu`).
- Warna lewat token di `web/src/app/globals.css` (`--ui-*`, `--ok`, `--warn`, `--danger`): hijau dan oranye proyek, terang dan gelap mengikuti sistem.
- Aksi yang menghapus atau tidak bisa dibatalkan memakai konfirmasi. Izin tetap diperiksa server.
- CSS lama berada di `@layer legacy` dan hanya berlaku pada halaman **tanpa** kerangka dashboard. Dashboard memakai reset sendiri di `@layer base`.

## Verifikasi (2026-12-11)

Dijalankan pada build produksi lokal dengan data seed fiktif, Chrome lewat `playwright-core`.

- Muat halaman: 420 kombinasi (4 peran; 360, 390, 768, 1280, 1440 px; terang dan gelap). Tanpa galat konsol, permintaan gagal, atau gulir horizontal halaman. Tabel lebar menggulir di dalam wadahnya.
- Alur klik: 29 lulus dua kali berturut-turut, tanpa galat konsol.
- Tangkapan layar diperiksa dengan mata untuk sebagian kombinasi, bukan semua 420.
- Halaman publik dibandingkan piksel dengan commit sebelumnya (390 dan 1280 px, terang dan gelap): selisih paling besar 0,08%, di `/status`.

## Per route

| Route | Peran yang dimuat | Komponen utama | Alur yang diklik |
|---|---|---|---|
| `/dashboard` | pemilik, penghuni, teknisi, calon | Card, Table, Badge, Button | menu akun, keluar |
| `/rooms` | pemilik, penghuni, teknisi, calon | Table, Dialog, Badge | tambah kamar, nomor ganda |
| `/floors` | pemilik | Tabs, Card, Dialog, AlertDialog | tambah lantai, taruh kamar, simpan, muat ulang |
| `/tenants` | pemilik | Table, Dialog | tambah penghuni dengan akun |
| `/contracts` | pemilik, penghuni | Table, Dialog, AlertDialog | akhiri kontrak, dialog di ponsel |
| `/agreements` | pemilik, penghuni | Card, Accordion, Dialog, Checkbox | buat draf, tanda tangan |
| `/bookings` | pemilik, calon | Card, Table, Dialog, AlertDialog | antre, keluar antrean, pesan, uang muka, batalkan, jadikan kontrak |
| `/handovers` | pemilik, penghuni | Card, Table, AlertDialog | tambah barang, simpan draf |
| `/invoices` | pemilik, penghuni | Table, Dialog | buat tagihan |
| `/payments` | pemilik, penghuni | Card, Table, Dialog, AlertDialog | unggah bukti, tolak, VA simulasi |
| `/finance` | pemilik | Card, Table | simpan aturan |
| `/meters` | pemilik | Table, Dialog | catat bacaan |
| `/expenses` | pemilik | Table, Dialog, AlertDialog | catat, filter periode, hapus |
| `/listing` | pemilik | Card, Input, Checkbox | terbitkan halaman |
| `/tickets` | pemilik, penghuni, teknisi | Table, Dialog, NativeSelect | buat dengan foto, tugaskan |
| `/announcements` | pemilik, teknisi | Card, Dialog, AlertDialog | terbitkan, sematkan, hapus |
| `/staff` | pemilik | Table, Dialog, AlertDialog | cabut akses |
| `/audit` | pemilik | Table | hanya baca |
| `/notifications` | semua peran | Card, Checkbox | simpan preferensi |
| `/privacy` | semua peran | Card, Table, Checkbox | unduh data, hapus akun |

## Belum

- Skrip uji peramban ada di luar repositori (folder sementara), jadi belum bisa diulang oleh orang lain atau CI.
- Tidak semua tombol diklik. Misalnya prioritas dan penawaran antrean, hapus lantai atau properti, unggah foto kamar, berlakukan potongan deposit, dan tandai notifikasi terbaca hanya diperiksa tampilannya; logika server-nya diuji Vitest.
- Pencarian, filter, pagination, dan pengurutan tabel tidak ada sebelum migrasi dan tidak ditambahkan (lihat T2d.4).
- Animasi buka-tutup dialog dan menu (`tw-animate-css`) tidak dipasang. Pesan sukses di dashboard belum ada; toast (Sonner) dipakai untuk galat dan keterangan di dashboard dan halaman auth.
- Belum diuji: Safari, Firefox, perangkat fisik, pembaca layar, dan pemeriksaan kontras otomatis.
- Tangkapan layar di `docs/screenshots/` masih memperlihatkan desain lama.
