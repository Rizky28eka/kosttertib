# Tinjauan keamanan (T6.1)

Tanggal: 2026-12-08. Dikerjakan agen pengembang, **bukan** uji penetrasi independen.
Cara: pembacaan kode, `pnpm audit --prod`, pemindaian riwayat Git, tes otomatis, dan probe tanpa
login terhadap situs produksi.

## Temuan dan perbaikan

| # | Temuan | Tingkat | Perbaikan | Bukti |
|---|---|---|---|---|
| S1 | `/auth/refresh` mengalihkan ke `https://localhost:3100` di balik nginx; sesi web putus setelah 15 menit | Kritis | Alamat relatif | `security.test.ts`; terbukti di produksi sebelum perbaikan |
| S2 | Pengalihan terbuka lewat `/\situs-lain` | Tinggi | `safePath` | `security.test.ts` |
| S3 | Teknisi bisa membuka semua berkas organisasi (bukti bayar, PDF kontrak) | Tinggi | Hanya foto tiket yang ditugaskan | `security.test.ts` |
| S4 | Batas laju nginx bisa dilewati karena Server Action menerima POST di URL lain | Sedang | Batas di dalam aplikasi untuk aksi autentikasi dan tRPC | kode `lib/limit.ts` |
| S5 | Pesan galat internal (query dan parameter) bisa terkirim ke klien | Sedang | Pesan umum, rinciannya hanya di log | `security.test.ts` |
| S6 | Permintaan bercookie dari subdomain lain diterima | Sedang | Pemeriksaan `Origin` pada tRPC, unggah, ekspor data | `security.test.ts` |
| S7 | Refresh token dan token atur ulang bisa dipakai dua kali bila bersamaan | Rendah | Klaim atomik | `security.test.ts` |
| S8 | Unggahan web di atas 1 MB membuat galat server | Sedang (keandalan) | Batas 6 MB | uji browser |
| S9 | Skrip cadangan dan pemulihan memberi kata sandi basis data sebagai argumen proses | Sedang (server bersama) | `pg-url.sh` memindahkannya ke `PGPASSWORD` | uji pemisah dan gladi dengan URL bersandi; **belum dirilis** |

## Diperiksa, tidak ditemukan masalah

- Injeksi SQL: semua query lewat Drizzle berparameter; tidak ada `sql.raw`.
- XSS: keluaran lewat React; satu `dangerouslySetInnerHTML` (data terstruktur) meloloskan `<`.
- Otorisasi: matriks peran diperiksa di server, tiap sel diuji; peran dibaca dari basis data tiap permintaan; pemisahan antar organisasi diuji.
- Kata sandi: scrypt bergaram; kunci setelah 5 gagal. Token sesi disimpan sebagai HMAC.
- Rahasia: tidak ditemukan di riwayat Git; `.env` tidak pernah di-commit.
- Unggahan: jenis diperiksa dari isi berkas, maksimal 5 MB, nama acak, `nosniff`.

## Konfigurasi server (diperiksa baca-saja)

Sesuai: firewall hanya membuka 22, 80, 443; PostgreSQL hanya `localhost`; peran basis data bukan
superuser dan tidak bisa membuat basis data; peran lain tidak boleh terhubung; `.env` 600; folder
750; TLS 1.2 dan 1.3; layanan berjalan sebagai pengguna tanpa hak istimewa. Tidak ada galat
aplikasi dalam 24 jam saat diperiksa.

## Risiko yang masih terbuka

| Risiko | Tingkat | Catatan |
|---|---|---|
| Pendaftaran memberi tahu bila email sudah terdaftar | Rendah | Perlu verifikasi email untuk menutupnya |
| Belum ada verifikasi email saat mendaftar | Sedang | Orang bisa mendaftar memakai email orang lain |
| Kunci akun setelah 5 gagal bisa dipakai untuk mengunci orang lain | Rendah | Diimbangi batas laju per alamat |
| CSP belum membatasi `script-src` | Rendah | Perlu nonce di Next.js |
| Cookie tanpa awalan `__Host-` | Rendah | Subdomain lain bisa menanam cookie |
| Tidak ada autentikasi dua langkah untuk pemilik | Sedang | Belum ada di rencana |
| 2 peringatan `moderate` pada `minimatch` (rantai build Expo) | Rendah | Tidak ikut di server web |
| SSH server mengizinkan `root` dan masuk dengan kata sandi; `X11Forwarding` aktif | **Tinggi** | Server bersama; perubahan menunggu persetujuan pemilik |
| 20 pembaruan paket tertunda di server | Sedang | `unattended-upgrades` aktif |
| MASVS (mobile) | Belum diperiksa | Aplikasi mobile belum dirilis |

**Status T6.1: belum dicentang**: temuan SSH server (tinggi) masih terbuka, MASVS belum diperiksa, S1-S8 sudah dirilis (`c137a74`); S9 belum.
