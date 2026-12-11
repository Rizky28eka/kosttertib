# Rencana implementasi: KostTertib

Rencana ini ditulis agar bisa dikerjakan **secara manual** atau oleh **agen lain** tanpa konteks tambahan. Baca juga [AGENTS.md](../AGENTS.md).

## Cara memakai

1. Baca berurutan: [masalah.md](masalah.md), [fitur.md](fitur.md), [stack.md](stack.md), [arsitektur.md](arsitektur.md), [peran.md](peran.md), [integrasi.md](integrasi.md), [ai.md](ai.md), [mobile.md](mobile.md).
2. Ambil **tugas pertama yang belum dicentang** yang semua prasyaratnya sudah selesai. Fase dikerjakan berurutan; di dalam fase, tugas dengan nomor berbeda boleh paralel bila tidak menyentuh berkas yang sama.
3. Kerjakan satu tugas per cabang dan satu commit bermakna. Tulis tes lebih dulu bila tugas mengubah aturan bisnis.
4. Centang tugas (`- [x]`) **hanya** setelah kriteria "Selesai bila" terbukti oleh tes atau pemeriksaan yang bisa diulang. Tulis bukti singkat (perintah dan hasil) di deskripsi commit atau catatan PR.
5. Bila tugas ternyata salah atau terlalu besar, ubah rencana ini lebih dulu (commit terpisah), baru lanjutkan.

## Struktur folder

| Folder             | Isi                                   |
| ------------------ | ------------------------------------- |
| `web/`             | Next.js + tRPC: web dan server        |
| `mobile/`          | Expo: aplikasi penghuni dan pengelola |
| `packages/shared/` | Tipe dan validasi bersama             |
| `docs/`            | Dokumen rancangan dan rencana ini     |

## Perintah baku (sesuaikan bila berbeda)

| Teknologi           | Pasang dan jalankan              | Uji                             |
| ------------------- | -------------------------------- | ------------------------------- |
| Next.js             | `pnpm install && pnpm dev`       | `pnpm test && pnpm build`       |
| Expo / React Native | `pnpm install && npx expo start` | `pnpm test && npx tsc --noEmit` |

## Definisi selesai (berlaku untuk setiap tugas)

- Kode lolos linter dan pemeriksaan tipe.
- Ada tes otomatis untuk perilaku baru, termasuk kasus gagal dan peran yang tidak berwenang (harus ditolak server, bukan hanya disembunyikan di antarmuka).
- Tidak ada rahasia di repositori; konfigurasi baru ditambahkan ke `.env.example`.
- Perubahan skema lewat migrasi yang bisa diulang; data contoh fiktif.
- Dokumen yang terdampak diperbarui.
- Fitur dengan AI punya jalur tanpa AI.

## Fase 0: fondasi repositori

- [x] **T0.1 Perancah folder dan alat**
  - Hasil: Setiap folder pada tabel struktur berisi proyek yang bisa dibangun dan dites (kosong tetapi hijau).
  - Selesai bila: Perintah pasang dan uji pada tabel perintah baku berjalan sukses di komputer bersih.
  - Bukti: `pnpm install`, `pnpm test` (shared 5, web 179, mobile 8 lulus), `pnpm build` (web, 17 rute), `npx tsc --noEmit` mobile bersih; `npx expo export --platform ios` membundel mobile. Belum dicoba di komputer yang benar-benar bersih; CI menjalankan dari nol.
- [x] **T0.2 Linter, format, dan pemeriksaan tipe**
  - Hasil: Konfigurasi linter dan format untuk tiap folder, plus skrip satu perintah di akar.
  - Selesai bila: Satu perintah memeriksa seluruh repositori dan gagal bila ada pelanggaran.
  - Bukti: `pnpm check` (eslint + prettier --check + tsc semua paket) lulus; pelanggaran lint membuatnya keluar dengan kode 1.
- [x] **T0.3 Konfigurasi dan rahasia**
  - Hasil: Pemuatan `.env` dengan validasi (aplikasi menolak start bila variabel wajib kosong).
  - Selesai bila: Menghapus satu variabel wajib membuat aplikasi berhenti dengan pesan jelas.
  - Bukti: menghapus `AUTH_SECRET` dari `.env` lalu `pnpm db:migrate` berhenti dengan pesan "Konfigurasi tidak valid ... AUTH_SECRET"; `web/src/server/env.test.ts`.
- [x] **T0.4 CI**
  - Hasil: Alur CI yang menjalankan pemeriksaan dan tes seluruh folder pada tiap push.
  - Selesai bila: Cabang dengan tes gagal menandai CI merah.
  - Bukti: `.github/workflows/ci.yml`. Push ke main: run hijau; cabang sementara dengan tes sengaja gagal: run merah (cabang sudah dihapus).
- [x] **T0.5 Data contoh fiktif**
  - Hasil: Skrip seed yang membuat data demo fiktif (bukan data nyata) untuk tiap peran.
  - Selesai bila: Setelah seed, setiap peran bisa masuk dan melihat data yang sesuai.
  - Bukti: `web/scripts/seed.test.ts` (tiap peran masuk dan melihat data sesuai perannya; seed dua kali tidak menggandakan).

## Fase 1: data, akun, dan peran

- [x] **T1.1 Skema dan migrasi**
  - Hasil: Skema untuk: Kos, Kamar, Penghuni, Kontrak, Tagihan, Pembayaran, Tiket, Pengumuman, dengan kunci asing, indeks, dan batasan (constraint) yang menjaga aturan penting di basis data.
  - Selesai bila: Migrasi naik dan turun berjalan di basis data kosong; tes memverifikasi batasan utama.
  - Bukti: `web/src/server/db/schema.test.ts`. Catatan: migrasi "turun" hanya rollback penuh (`db:down`), karena drizzle-kit tidak punya down per langkah.
- [x] **T1.2 Autentikasi**
  - Hasil: Daftar, masuk, keluar, ubah dan atur ulang kata sandi, serta sesi/token berumur pendek dengan pembaruan; berlaku untuk web dan mobile.
  - Selesai bila: Tes mencakup kata sandi salah, token kedaluwarsa, dan pembatasan percobaan masuk.
  - Bukti: `web/src/server/auth.test.ts` (sandi salah, token kedaluwarsa, rotasi refresh, kunci setelah 5 gagal, ubah/atur ulang sandi). Email reset memakai adaptor log (SMTP/Resend di T4.4).
- [x] **T1.3 RBAC**
  - Hasil: Peran (Pemilik, Pengelola, Teknisi, Penghuni, Calon penghuni) dan penjaga izin di server; pemisahan data per organisasi atau lingkungan.
  - Selesai bila: Matriks izin di [peran.md](peran.md) terisi lengkap, dan setiap selnya menjadi satu tes otomatis.
  - Bukti: `web/src/server/rbac.test.ts` (100 sel peran x aksi + 20 tes tanpa login) dan isolasi organisasi di `flows.test.ts`. Peran dicek dari DB tiap permintaan.
- [x] **T1.4 Log audit**
  - Hasil: Pencatatan aksi sensitif (siapa, kapan, apa, nilai sebelum dan sesudah) yang tidak bisa diubah dari aplikasi.
  - Selesai bila: Tes memastikan aksi sensitif tercatat dan tidak ada jalur untuk mengubah log.
  - Bukti: `schema.test.ts` (pemicu menolak UPDATE/DELETE/TRUNCATE) dan `flows.test.ts` (aksi tercatat; tak ada prosedur API pengubah log). Pemilik dengan hak superuser basis data tentu tetap bisa menghapus pemicu; itu di luar aplikasi.
- [x] **T1.5 Kontrak API**
  - Hasil: Kontrak API berupa tipe router tRPC (`AppRouter`) yang dipakai web dan mobile (keputusan pemilik 2026-12-08, opsi (a); tanpa OpenAPI).
  - Selesai bila: Klien web dan mobile memakai tipe yang diturunkan dari router, bukan ditulis tangan, dan ketidakcocokan menggagalkan pemeriksaan tipe.
  - Bukti (2026-12-08): `web` dan `mobile/src/api/client.ts` memakai `AppRouter`. Mengganti nama `invoices.list` sementara membuat `pnpm typecheck` gagal di `web` (dashboard, seed) dan di `mobile` (`app/(tabs)/tagihan.tsx`); CI menjalankan pemeriksaan ini di tiap push.

## Fase 2: fitur inti

Setiap fitur dikerjakan sebagai potongan vertikal: basis data, API, web, mobile bila relevan, dan tes.

- [x] **T2.1 Kamar, tipe, harga, fasilitas, dan status (kosong, terisi, perbaikan)**
  - Scope teknis: Tabel `rooms` (`property_id`, `code`, `room_type`, `monthly_price`, `facilities` JSONB, `status` enum `vacant|occupied|maintenance`, indeks unik `(property_id, code)`); router tRPC `room.*` (`list`, `get`, `create`, `update`, `setStatus`) dengan validasi Zod di `packages/shared`; halaman web daftar dan form kamar (state memuat, kosong, galat, dan filter status).
  - Aturan bisnis & kasus tepi: Hanya `Pemilik`/`Pengelola` yang dapat membuat atau mengubah kamar (`403` untuk `Teknisi`/`Penghuni`/`Calon penghuni`); kamar berstatus `occupied` dengan kontrak aktif tidak boleh diubah langsung ke `vacant` atau dihapus (`409`); semua mutasi diisolasi per `organization_id` dan dicatat di log audit.
  - Selesai bila: CRUD kamar dan transisi status berjalan dari web/API oleh peran berwenang, ditolak server untuk peran lain, dan perubahan harga/status tercatat di log audit.
  - Uji: Tes integrasi API (`flows.test.ts`, `rbac.test.ts`), tes lapisan HTTP (`http.test.ts`), dan uji alur web untuk tambah/ubah status kamar.
  - Bukti: `flows.test.ts` (kamar), `rbac.test.ts`, `src/app/api/http.test.ts`. Catatan: "uji alur di web" dipenuhi oleh tes lapisan HTTP, belum tes browser; tampilan mobile untuk kamar belum ada.
- [x] **T2.2 Penghuni, kontrak, dan deposit**
  - Scope teknis: Tabel `residents` dan `contracts` (`room_id`, `resident_id`, `start_date`, `end_date`, `monthly_rent`, `deposit_amount`, `deposit_status`, `status` enum `active|ended|terminated`, indeks parsial unik 1 kontrak `active` per kamar); router tRPC `resident.*` dan `contract.*` (`create`, `end`, `refundDeposit`); halaman web daftar penghuni, form kontrak, dan ringkasan deposit.
  - Aturan bisnis & kasus tepi: Pembuatan kontrak aktif otomatis mengubah status kamar menjadi `occupied` dalam satu transaksi DB; kamar yang sudah memiliki kontrak aktif menolak kontrak baru (`409`); pengakhiran kontrak mengembalikan status kamar ke `vacant` dan mencatat status deposit (`held|refunded|forfeited`); `Penghuni` hanya dapat melihat kontrak miliknya sendiri.
  - Selesai bila: Siklus hidup penghuni-kontrak-deposit berjalan atomik dari awal sampai pengakhiran oleh `Pemilik`/`Pengelola`, tanpa kamar ganda atau deposit negatif.
  - Uji: Tes integrasi pembuatan kontrak paralel/ganda, pengakhiran dan pengembalian deposit, serta isolasi RBAC (`Penghuni` ditolak mengakses kontrak penghuni lain).
  - Bukti: `flows.test.ts` (kontrak, deposit, penghuni, staf). Catatan sama dengan T2.1.
- [x] **T2.3 Tagihan bulanan otomatis (sewa, listrik, air, internet)**
  - Scope teknis: Tabel `invoices` dan `invoice_items` (`contract_id`, `period_month`, `due_date`, `total_amount`, `status` enum `unpaid|partial|paid|overdue`, indeks unik `(contract_id, period_month)`); worker `pg-boss` terjadwal tanggal 1 pukul 01:00 WIB dengan job idempoten per periode; router tRPC `invoice.*` (`list`, `generatePeriod`, `getById`); halaman web daftar tagihan dan rincian komponen.
  - Aturan bisnis & kasus tepi: Penagihan per kontrak per bulan dijamin tepat sekali lewat kunci unik meski job `pg-boss` atau pemicu manual berjalan bersamaan; kontrak yang belum mulai atau sudah berakhir pada periode target dilewati; `Penghuni` hanya melihat tagihan miliknya (`403`/`404` untuk tagihan lain).
  - Selesai bila: Job bulanan dan pemicu manual menghasilkan tagihan beserta rincian sewa/listrik/air/internet tanpa duplikasi, dan dapat diakses sesuai peran.
  - Uji: Tes integrasi `invoicing.test.ts` (eksekusi berurutan, 6 paralel, duplikasi job `pg-boss`), tes RBAC, dan uji alur web daftar tagihan.
  - Bukti: `invoicing.test.ts` (tepat sekali per kamar per bulan: dua kali berurutan, 6 bersamaan, dan isi job pg-boss dua kali). Worker `pnpm worker` mendaftarkan jadwal tgl 1 pukul 01:00 WIB (terlihat di `pgboss.schedule`; belum teramati menembak). Komponen tagihan listrik/air/internet tetap per kontrak; meter variabel menunggu T2b.4. Tampilan mobile: lihat T3.2.
- [x] **T2.4 Pembayaran dengan bukti dan pencocokan otomatis**
  - Scope teknis: Tabel `payments` (`invoice_id`, `amount`, `method`, `proof_url`, `status` enum `pending|confirmed|rejected`, `confirmed_by`, `confirmed_at`); endpoint unggah bukti `/api/upload` (validasi tipe MIME dan ukuran); router tRPC `payment.*` (`submit`, `confirm`, `reject`, `list`); halaman web unggah bukti (`Penghuni`) dan antrean verifikasi (`Pengelola`/`Pemilik`).
  - Aturan bisnis & kasus tepi: Bukti bayar wajib untuk transfer manual; nominal <= 0 atau melebihi sisa tagihan ditolak (`400`/`409`); konfirmasi mengunci baris tagihan (`SELECT FOR UPDATE`), menandai `paid` otomatis bila total terkonfirmasi sama dengan `total_amount` atau `partial` bila cicilan; `Penghuni` dilarang mengonfirmasi pembayarannya sendiri (`403`).
  - Selesai bila: Penghuni mengunggah bukti bayar, pengelola memverifikasi/menolak, dan status tagihan otomatis berubah sesuai nominal terkonfirmasi tanpa kondisi balap.
  - Uji: Tes integrasi `flows.test.ts` (bukti wajib, cicilan, kelebihan nominal ditolak, konfirmasi melunasi, akses silang penghuni ditolak) dan uji alur web.
  - Bukti: `flows.test.ts` (bukti wajib, cicilan, kelebihan ditolak, konfirmasi melunasi, tagihan orang lain). Catatan: "pencocokan otomatis" = menandai nominal sama dengan sisa tagihan; konfirmasi otomatis lewat Midtrans/bank menunggu T4.2.
- [x] **T2.5 Tiket keluhan dan perawatan dengan status**
  - Scope teknis: Tabel `tickets` (`room_id`, `reporter_id`, `assignee_id`, `category`, `priority`, `description`, `photo_urls` JSONB, `status` enum `open|in_progress|resolved|closed`); router tRPC `ticket.*` (`create`, `assign`, `updateStatus`, `list`); halaman web daftar tiket untuk `Penghuni`, `Pengelola`, dan `Teknisi` (state memuat, kosong, galat).
  - Aturan bisnis & kasus tepi: Transisi status tervalidasi (`open -> in_progress -> resolved -> closed`, menolak lompatan ilegal `409`); `Penghuni` hanya bisa membuat tiket untuk kamarnya sendiri dan melihat tiket miliknya; `Teknisi` hanya bisa melihat dan memperbarui tiket yang ditugaskan kepadanya (`403` untuk tiket lain).
  - Selesai bila: Penghuni melapor keluhan dengan foto, pengelola menugaskan teknisi, dan teknisi/pengelola menandai selesai sesuai alur status yang sah.
  - Uji: Tes integrasi transisi status, penugasan teknisi, cakupan data `Penghuni`/`Teknisi`, serta uji alur web.
  - Bukti: `flows.test.ts` (tiket: cakupan penghuni/teknisi, transisi status, penugasan, foto). Catatan sama dengan T2.1; mobile: lihat T3.3.
- [x] **T2.6 Pengumuman dan aturan kos**
  - Scope teknis: Tabel `announcements` dan `house_rules` (`property_id`, `title`, `body`, `is_pinned`, `published_at`, `created_by`); router tRPC `announcement.*` dan `houseRule.*` (`list`, `create`, `update`, `delete`); halaman web papan pengumuman dan aturan kos dengan tampilan baca untuk `Penghuni` dan editor untuk `Pemilik`/`Pengelola`.
  - Aturan bisnis & kasus tepi: Hanya `Pemilik`/`Pengelola` yang boleh membuat, menyematkan, atau menghapus pengumuman/aturan (`403` untuk peran lain); `Penghuni` dan `Teknisi` hanya membaca item milik organisasinya yang sudah terbit; penghapusan tercatat di log audit.
  - Selesai bila: Pengumuman dan aturan kos dapat diterbitkan pengelola/pemilik, langsung tampil bagi penghuni dalam organisasi yang sama, dan terisolasi antar kos.
  - Uji: Tes integrasi CRUD pengumuman dan aturan kos, tes RBAC semua peran, serta uji alur web.
  - Bukti: `flows.test.ts` (pengumuman dan aturan kos). Catatan sama dengan T2.1.

## Fase 2b: fitur profesional (v1)

Dikerjakan setelah fase 2 stabil. Urutan di dalam fase ini boleh disesuaikan dengan nilai bagi pengguna.

- [x] **T2b.1 Beberapa properti dan lantai dengan denah kamar**
  - Scope teknis: Tabel `floors` (`property_id`, `floor_number`, `name`); posisi kamar disimpan di `rooms` (`floor_id`, `grid_x`, `grid_y`) dengan indeks unik per sel agar tumpang tindih ditolak basis data; router tRPC `properties.*` (termasuk `delete`) dan `floors.*` (`list`, `create`, `delete`, `saveLayout`); halaman web pemilih properti aktif dan kanvas denah interaktif per lantai yang menampilkan status kamar.
  - Aturan bisnis & kasus tepi: Nomor lantai unik per properti; koordinat kamar tidak boleh bertumpuk di grid lantai yang sama (`409`); penghapusan lantai/properti ditolak jika masih memiliki kamar atau kontrak aktif (`409`); seluruh query memfilter `organization_id` dan `property_id` yang diizinkan.
  - Selesai bila: Pemilik dapat menambah multi-properti (sesuai matriks peran); pemilik/pengelola dapat menyusun denah lantai, dan memantau okupansi visual per lantai di web.
  - Uji: Tes integrasi keunikan lantai/koordinat dan proteksi hapus, tes RBAC, serta tes komponen kanvas denah web.
  - Bukti (2026-12-08): `web/src/server/floors.test.ts` (7: keunikan nomor lantai, simpan/tukar posisi, sel bertumpuk dan kamar ganda ditolak, isolasi properti dan organisasi, proteksi hapus, peran ditolak) dan `web/src/components/FloorPlan.test.tsx` (4). Dicoba di Chrome headless terhadap build produksi lokal: tambah lantai, taruh kamar, tersimpan setelah muat ulang, pesan nomor ganda, tanpa galat konsol, lebar 320px tanpa gulir halaman. Skrip browser itu belum menjadi bagian CI. Kisi 8 kolom x 12 baris.
- [x] **T2b.2 Kontrak digital dengan tanda tangan dan perpanjangan otomatis**
  - Scope teknis: Kolom tambahan pada `contracts` (`template_version`, `signed_pdf_url`, `resident_signature_hash`, `signed_at`, `auto_renew`, `renewal_notice_days`); worker `pg-boss` harian untuk mendeteksi kontrak mendekati `end_date` dan membuat perpanjangan otomatis; endpoint pembuatan PDF kontrak; layar web dan mobile penandatanganan digital.
  - Aturan bisnis & kasus tepi: Kontrak berstatus `draft` tidak bisa menjadi `active` sebelum ditandatangani penghuni (`409`); tanda tangan mengunci isi pasal (hash SHA-256) sehingga perubahan nominal/tanggal setelah tanda tangan mewajibkan kontrak baru; perpanjangan otomatis idempoten dan dilewati jika penghuni mengajukan berhenti.
  - Selesai bila: Penghuni menandatangani kontrak secara digital, PDF bertanda tangan tersimpan privat, dan kontrak `auto_renew` diperpanjang otomatis sesuai jadwal tanpa duplikasi.
  - Uji: Tes integrasi alur tanda tangan dan verifikasi hash, tes worker perpanjangan otomatis (termasuk kasus batal), serta uji E2E tanda tangan.
  - Bukti (2026-12-08): Draf disimpan di tabel `agreements`; kontrak baru dibuat saat penghuni menandatangani (nama lengkap, kata sandi, sidik SHA-256). Jalur kontrak langsung (tanda tangan di kertas) tetap ada. Perpanjangan memajukan tanggal akhir kontrak dengan harga tetap, dicatat di `contract_renewals`, dijalankan job harian. `web/src/server/agreements.test.ts` (7) dan matriks izin. Dicoba di Chrome headless pada build produksi lokal: buat draf, tanda tangan, unduh PDF, ajukan berhenti. Templat versi 2026-12.1 disusun agen atas permintaan pemilik dan **belum ditinjau ahli hukum**. Bukan tanda tangan elektronik tersertifikasi. Belum ada layar mobile.
- [x] **T2b.3 Aturan denda dan keringanan yang dapat diatur, dengan persetujuan**
  - Scope teknis: Tabel `late_fee_rules` (`organization_id`, `daily_rate_bps`/`fixed_daily`, `grace_days`, `max_cap`) dan `waiver_requests` (`invoice_id`, `requested_by`, `approved_by`, `amount`, `reason`, `status` enum `pending|approved|rejected`); job harian `pg-boss` menghitung denda deterministik setelah `due_date + grace_days`; router tRPC `finance.*` (`setLateFeeRule`, `requestWaiver`, `reviewWaiver`); halaman web pengaturan denda dan persetujuan keringanan.
  - Aturan bisnis & kasus tepi: `Pengelola` dapat mengajukan keringanan, tetapi hanya `Pemilik` yang boleh menyetujui/menolak dan tidak boleh menyetujui pengajuannya sendiri (`403`/`409`); keringanan yang disetujui mengurangi sisa tagihan dan melunasi otomatis jika sisa == 0; perubahan aturan dan persetujuan masuk log audit.
  - Selesai bila: Denda keterlambatan terhitung otomatis sesuai batas maksimum, pengajuan dan persetujuan keringanan berjalan sesuai pemisahan wewenang, dan tampil di web.
  - Uji: Tes integrasi `finance.test.ts` (kalkulasi denda dengan batas, pengajuan oleh pengelola, penolakan self-approval, pelunasan oleh keringanan) serta uji alur web.
  - Bukti: `web/src/server/finance.test.ts` (denda per hari dengan batas, deterministik; pengajuan oleh pengelola, persetujuan oleh pemilik, tidak ada persetujuan sendiri; keringanan melunasi sisa). Halaman web `/finance` (ditambahkan di 6c3a0fa); belum ada tes browser. Aturan denda per organisasi (pemilik), bukan per kontrak.
- [x] **T2b.4 Pembacaan meter listrik dan air per kamar untuk tagihan variabel**
  - Scope teknis: Tabel `utility_meters` dan `meter_readings` (`room_id`, `utility_type` enum `electricity|water`, `period_month`, `reading_value`, `photo_url`, `recorded_by`, indeks unik `(room_id, utility_type, period_month)`); integrasi ke generator tagihan `invoicing` (`(akhir - awal) * tarif`); router tRPC `meter.*` (`recordReading`, `listByRoom`); form input meter di web dan mobile (`Pengelola`/`Teknisi`).
  - Aturan bisnis & kasus tepi: Angka meter baru tidak boleh lebih kecil dari pembacaan periode sebelumnya (`400`/`409`); jika belum ada pembacaan pada periode penagihan, sistem jatuh ke nominal tetap kontrak (fallback); satu periode hanya memiliki satu bacaan sah per utilitas per kamar.
  - Selesai bila: Pengelola mencatat meter bulanan, selisih pemakaian otomatis masuk komponen tagihan variabel (atau fallback ke nominal tetap jika kosong), dan terlindungi dari angka mundur.
  - Uji: Tes integrasi `finance.test.ts` (selisih x tarif, fallback tarif tetap, penolakan angka turun, isolasi organisasi) dan uji alur input meter web/mobile.
  - Bukti: `finance.test.ts` (selisih meter x tarif masuk tagihan, fallback ke nominal tetap, angka tidak boleh turun, isolasi). Halaman web `/meters` (6c3a0fa); belum ada tes browser maupun tampilan mobile.
- [x] **T2b.5 Pencatatan pengeluaran dan laba per kamar**
  - Scope teknis: Tabel `expenses` (`property_id`, `room_id` nullable untuk biaya bersama, `category`, `amount`, `incurred_at`, `receipt_url`, `created_by`); router tRPC `finance.*` (`recordExpense`, `roomProfitReport`); kalkulasi laba per kamar = pemasukan terkonfirmasi - biaya langsung kamar - alokasi rata biaya bersama properti; halaman web buku kas pengeluaran dan laporan laba per kamar.
  - Aturan bisnis & kasus tepi: Laporan laba per kamar hanya dapat diakses `Pemilik` (`403` untuk `Pengelola`/`Teknisi`/`Penghuni`); pembagian biaya bersama memakai pembulatan ke bawah (integer rupiah) agar tidak melampaui total; mutasi pengeluaran dicatat di log audit.
  - Selesai bila: Pengeluaran langsung dan bersama tercatat, serta laporan laba rugi per kamar dapat dilihat pemilik di web dengan angka akurat dan terisolasi per organisasi.
  - Uji: Tes integrasi `finance.test.ts` (kalkulasi laba langsung + bersama, pembulatan, pembatasan akses `Pemilik`) dan uji komponen laporan web.
  - Bukti: `finance.test.ts` (laba per kamar = pemasukan terkonfirmasi - biaya langsung - bagian biaya bersama; laporan hanya pemilik). Biaya bersama dibagi rata, sisa bulat dibuang. Halaman web `/expenses` (6c3a0fa); belum ada tes browser.
- [x] **T2b.6 Serah terima kamar dengan daftar periksa dan foto (masuk dan keluar)**
  - Scope teknis: Tabel `handovers` dan `handover_items` (`contract_id`, `type` enum `checkin|checkout`, `checklist` JSONB kondisi item, `photo_urls` JSONB, `deduction_amount`, `signed_at`); router tRPC `handover.*` (`create`, `submitChecklist`, `confirm`); form serah terima berfoto di web dan mobile (`Pengelola` dan `Penghuni`).
  - Aturan bisnis & kasus tepi: Serah terima `checkout` membandingkan kondisi terhadap `checkin` untuk menghitung potongan deposit yang sah; potongan deposit > `deposit_amount` ditolak (`400`); foto bukti wajib minimal 1 untuk item bertanda rusak.
  - Selesai bila: Pengelola dan penghuni menyelesaikan daftar periksa masuk/keluar beserta foto, selisih kerusakan tercatat, dan potongan deposit terhubung ke penyelesaian kontrak.
  - Uji: Tes integrasi pembuatan `checkin`/`checkout`, validasi potongan deposit, RBAC, serta uji alur serah terima di mobile/web.
  - Bukti (2026-12-08): Satu tabel `handovers` dengan daftar periksa JSONB (tanpa tabel `handover_items`). `web/src/server/handovers.test.ts` (8), matriks izin 3 aksi baru, `web/src/components/HandoverForm.test.tsx` (4). Dicoba di Chrome headless pada build produksi lokal dengan akun pengelola dan penghuni: masuk, setuju, keluar dengan foto dan potongan, setuju, tutup kontrak. Belum ada layar mobile.
- [x] **T2b.7 Daftar tunggu dan pemesanan kamar dengan uang muka**
  - Scope teknis: Tabel `waitlist_entries` dan `room_bookings` (`property_id`, `room_id` nullable untuk waitlist, `applicant_id`, `dp_amount`, `expires_at`, `status` enum `waiting|pending_dp|confirmed|expired|converted`); worker `pg-boss` untuk kedaluwarsa otomatis booking melewati `expires_at`; router tRPC `booking.*` (`joinWaitlist`, `createBooking`, `confirmDp`, `convertToContract`); layar web dan mobile untuk `Calon penghuni` dan `Pengelola`.
  - Aturan bisnis & kasus tepi: Penguncian baris kamar saat booking dibuat mencegah dua calon penghuni memesan kamar yang sama bersamaan (`409`); booking kedaluwarsa otomatis melepas kunci kamar; hanya `Calon penghuni` pemilik booking atau `Pengelola`/`Pemilik` yang dapat melihat detailnya.
  - Selesai bila: Calon penghuni dapat masuk daftar tunggu atau memesan kamar dengan DP, booking otomatis kedaluwarsa jika DP telat, dan pengelola dapat mengonversi booking menjadi kontrak aktif.
  - Uji: Tes integrasi balapan booking paralel pada 1 kamar, worker kedaluwarsa booking, konversi ke kontrak, serta tes RBAC `Calon penghuni`.
  - Bukti (2026-12-08): `web/src/server/bookings.test.ts` (8, termasuk dua calon berebut satu kamar), matriks izin 3 aksi baru. Dicoba di Chrome headless pada build produksi lokal: atur uang muka, daftar calon lewat `/join`, pesan, tandai uang muka, jadi kontrak. Kedaluwarsa dijalankan job tiap 10 menit dan juga saat data diakses. Uang muka diterima dan diverifikasi manual (belum lewat gerbang pembayaran).
  - Tambahan (2026-12-09): prioritas antrean dan penawaran kamar menjadi pemesanan (migrasi 0012), tes di `bookings.test.ts`; mobile: daftar, keluar, prioritas, tawarkan, diuji di `features/integration.test.ts`.

## Fase 2c: fitur kekinian (v2)

- [ ] **T2c.1 Pembayaran QRIS dan virtual account dengan pencocokan otomatis**
  - Scope teknis: Adaptor Midtrans (Core API QRIS dan VA) di balik antarmuka `PaymentGatewayPort`; tabel `payment_intents` (`invoice_id`, `external_id`, `method`, `qr_string`/`va_number`, `expires_at`, `idempotency_key`); webhook `/api/webhooks/midtrans` dengan verifikasi tanda tangan SHA-512; tampilan QRIS/VA dengan hitung mundur di web dan mobile (`T3.2`).
  - Aturan bisnis & kasus tepi: Webhook diverifikasi tanda tangannya dan diproses idempoten agar panggilan duplikat/paralel tidak menggandakan pembayaran; nominal webhook wajib cocok dengan `payment_intent` dan `invoice`; bila `MIDTRANS_ENABLED=false`, sistem tetap berjalan normal memakai unggah bukti manual (`T2.4`).
  - Selesai bila: Penghuni membuat QRIS/VA di sandbox Midtrans, webhook sandbox otomatis melunasi tagihan, dan mematikan `MIDTRANS_ENABLED` tidak mengganggu pembayaran manual.
  - Uji: Tes integrasi webhook paralel/duplikat dan tanda tangan tidak valid dengan adaptor tiruan, uji manual sandbox Midtrans, serta uji alur layar bayar.
  - Status (2026-12-09): sebagian. Ada: tabel `payment_intents` (migrasi 0013), mode `PAYMENT_SIMULATION=true` yang melunasi lewat penangan webhook bertanda tangan yang sama, tombol di web dan mobile; tes `online-payments.test.ts`, alur web dicoba di Chrome headless.
  - Tambahan (2026-12-11): virtual account. `PaymentGatewayPort.createVirtualAccount` (bank bca, bni, bri, permata, cimb; berlaku 24 jam, QRIS tetap 15 menit), migrasi 0015 (`method`, `bank`, `va_number`; `qr_string` boleh kosong), `payments.createVa`, ganti metode atau bank mengakhiri transaksi lama, pelunasan lewat webhook bertanda tangan yang sama. Bukti: `online-payments.test.ts` (3 tes VA) dan `integrations.test.ts` (muatan `bank_transfer`, nomor VA bank biasa dan Permata, jawaban tanpa nomor VA menjadi galat); `pnpm check`, `pnpm test` (web 416, mobile 56 lulus), `pnpm build` lulus. Halaman web `/payments` menampilkan nomor VA dan batas waktu (teks, bukan hitung mundur hidup); belum diuji di peramban.
  - Belum: uji sandbox Midtrans (butuh kunci; VA nyata dan bentuk jawaban Permata/BCA hanya diuji dengan fetch tiruan berdasarkan dokumentasi), gambar QR dan hitung mundur hidup, layar mobile untuk VA (T3.2), dan webhook untuk status `expire`/`cancel` (diabaikan; transaksi kedaluwarsa menurut jam kita sendiri).
- [ ] **T2c.2 Chat penghuni terpandu dan pengumuman terjadwal lewat WhatsApp**
  - Scope teknis: Adaptor WhatsApp Business Cloud API di balik `MessagingPort`; tabel `scheduled_broadcasts` dan `wa_message_logs` (`recipient_phone`, `template_name`, `idempotency_key`, `status`, `retry_count`); worker `pg-boss` untuk pengumuman terjadwal dan pengingat tagihan; halaman web penjadwalan siaran dan riwayat kirim.
  - Aturan bisnis & kasus tepi: Pesan keluar memakai template terpandu dengan batas laju per kos dan kunci idempoten agar tidak mengirim ganda saat retry; kegagalan API dicoba ulang dengan exponential backoff lalu ditandai `failed`; jika `WHATSAPP_ENABLED=false`, pengumuman tetap tampil di aplikasi tanpa galat.
  - Selesai bila: Pengelola menjadwalkan pengumuman dan pengingat tagihan ke sandbox WhatsApp, status terkirim/gagal tercatat di log, dan saklar mati menjaga aplikasi tetap normal.
  - Uji: Tes integrasi adaptor tiruan (retry, timeout, idempoten, saklar mati), verifikasi webhook status kirim, serta satu uji manual ke nomor uji sandbox.
- [x] **T2c.3 Halaman publik kamar kosong yang dapat dibagikan**
  - Scope teknis: Rute publik Next.js `/k/[slug]` (SSR/ISR dengan metadata Open Graph untuk pratinjau WhatsApp/sosial); endpoint publik `public.getPropertyListing` (hanya mengembalikan kamar berstatus `vacant`, foto kamar, fasilitas, harga, dan kontak kos); tombol salin tautan dan bagikan di dasbor `Pengelola`/`Pemilik`.
  - Aturan bisnis & kasus tepi: Tidak ada data sensitif (nama penghuni, kamar `occupied`, data keuangan) yang terekspos di endpoint publik; properti dengan publikasi nonaktif mengembalikan `404`; endpoint publik dilindungi rate limit.
  - Selesai bila: Tautan publik dapat dibuka tanpa login, menampilkan hanya kamar kosong beserta pratinjau OG yang valid, dan mengarahkan calon penghuni ke alur pemesanan (`T2b.7`).
  - Uji: Tes integrasi endpoint publik (memastikan kamar terisi dan data penghuni tidak bocor), tes `404` saat publikasi dimatikan, serta uji render halaman publik.
  - Bukti (2026-12-08): `web/src/server/listing.test.ts` (7), aksi izin `listing.manage`. Pembatas laju di aplikasi: halaman 60 dan foto 120 permintaan per menit per alamat. Foto publik hanya selama kamar ditawarkan. Dicoba di Chrome headless pada build produksi lokal: terbitkan, unggah foto, buka tanpa login, pratinjau OG, 404, 429. Satu foto per kamar. Tombol pesan mengarah ke daftar calon penghuni (`/join`). Pratinjau belum diuji di WhatsApp sungguhan.

## Fase 2d: fitur lintas aplikasi

Komponen bersama yang dibuat sekali lalu dipakai fitur lain.

- [ ] **T2d.1 Onboarding dengan data demo fiktif dan tur singkat**
  - Scope teknis: Wizard onboarding web saat organisasi baru pertama kali masuk (`organization.onboarding_completed_at` nullable), tombol "Isi Data Demo Fiktif" (memanggil seeder terisolasi per organisasi, aman dihapus sekali klik) dan tur interaktif 4 langkah (Kamar, Kontrak, Tagihan, Tiket) dengan status tersimpan per pengguna.
  - Aturan bisnis & kasus tepi: Data demo ditandai `is_demo = true` agar dapat dibersihkan sekaligus tanpa menyentuh data asli; hanya `Pemilik` yang dapat memicu atau menghapus data demo organisasinya (`403` untuk peran lain); pengisian ulang bersifat idempoten.
  - Selesai bila: Pemilik baru dapat mencoba alur inti dengan data demo fiktif, menyelesaikan atau melewati tur, dan membersihkan data demo sebelum memakai data sungguhan.
  - Uji: Tes integrasi pembuatan dan pembersihan data demo terisolasi per organisasi serta uji komponen langkah tur di web.
- [ ] **T2d.2 Web dapat dipasang (PWA) dan responsif sampai ponsel kecil**
  - Scope teknis: Berkas `manifest.webmanifest`, ikon aplikasi berbagai ukuran, Service Worker untuk caching aset statis dan halaman fallback luring; penyesuaian tata letak responsif Tailwind pada breakpoint `320px`–`375px` (tabel berubah menjadi kartu ringkas dan navigasi drawer).
  - Aturan bisnis & kasus tepi: Service Worker dilarang men-cache respons API privat/terautentikasi di penyimpanan publik agar data tidak bocor antar sesi; logout wajib membersihkan cache lokal.
  - Selesai bila: Aplikasi memenuhi syarat installability PWA di browser, tampil rapi tanpa gulir horizontal pada lebar 320px, dan alur inti tetap berjalan penuh di ponsel.
  - Uji: Pemeriksaan Lighthouse PWA, uji responsivitas viewport `320px` pada halaman tagihan/kamar/tiket, dan verifikasi pembersihan cache saat logout.
- [ ] **T2d.3 Pusat notifikasi: di dalam aplikasi, push, dan email, dengan preferensi per jenis**
  - Scope teknis: Tabel `notifications` (`user_id`, `type`, `title`, `body`, `link_url`, `read_at`) dan `notification_preferences` (`user_id`, `type`, `in_app`, `push`, `email`); router tRPC `notification.*` (`list`, `markRead`, `markAllRead`, `updatePreferences`); dispatcher terpusat via `pg-boss` ke in-app, FCM (`T4.6`), dan Email (`T4.4`); panel notifikasi di web dan mobile.
  - Aturan bisnis & kasus tepi: Preferensi per jenis per kanal dihormati sebelum pengiriman (kecuali email keamanan seperti reset kata sandi); pengguna hanya dapat membaca/mengubah notifikasi miliknya sendiri (`403`/`404` untuk milik orang lain); kegagalan push/email tidak membatalkan notifikasi in-app.
  - Selesai bila: Kejadian inti (tagihan terbit, bayar dikonfirmasi, tiket diperbarui) memicu notifikasi sesuai preferensi pengguna dan dapat ditandai terbaca.
  - Uji: Tes integrasi routing preferensi per kanal, isolasi pengguna, dan uji komponen panel notifikasi.
  - Status (2026-12-09): sebagian. Ada: tabel `notifications`, `notification_deliveries`, `notification_preferences` (migrasi 0014), router `notifications.*`, antrean kirim tiap menit dengan 3 percobaan, push simulasi (`PUSH_SIMULATION`), email lewat SMTP bila diatur, halaman web dan layar mobile. Tes `notifications.test.ts`. Belum: FCM/push nyata, uji komponen panel, pengingat jatuh tempo dan akhir kontrak sebagai notifikasi.
- [ ] **T2d.4 Pencarian global dan palet perintah (Ctrl/Cmd+K)**
  - Scope teknis: Endpoint tRPC `search.global` (PostgreSQL `ILIKE`/`pg_trgm` berindeks pada kamar, penghuni, tagihan, dan tiket); komponen Command Palette global (`Ctrl/Cmd+K`) dengan navigasi keyboard penuh, pengelompokan hasil per entitas, dan pintasan aksi cepat.
  - Aturan bisnis & kasus tepi: Hasil pencarian wajib difilter sesuai `organization_id` dan hak akses peran (`Penghuni` tidak melihat penghuni lain atau laporan keuangan; `Teknisi` hanya tiket yang ditugaskan); query < 2 karakter di-debounce dan dibatasi maksimal 5 hasil per kategori.
  - Selesai bila: Palet `Ctrl/Cmd+K` terbuka dari halaman mana pun, menampilkan hasil instan sesuai peran, dan dapat dinavigasi sepenuhnya dengan keyboard.
  - Uji: Tes integrasi `search.global` untuk kebocoran lintas organisasi/peran dan uji komponen navigasi keyboard palet perintah.
- [ ] **T2d.5 Impor dan ekspor CSV/XLSX dengan pratinjau dan laporan galat per baris**
  - Scope teknis: Utilitas parser dan generator CSV/XLSX; endpoint `importExport.preview` (validasi skema Zod per baris, mengembalikan ringkasan valid vs galat beserta nomor baris dan kolom) dan `importExport.commit` (transaksi atomik); ekspor CSV/XLSX untuk daftar kamar, tagihan, dan pengeluaran.
  - Aturan bisnis & kasus tepi: Ukuran berkas dibatasi (maks. 5 MB / 2.000 baris); formula injection (`=`, `+`, `-`, `@` di awal sel CSV) disanitasi saat ekspor; hanya `Pemilik`/`Pengelola` yang dapat mengimpor atau mengekspor data massal (`403` untuk peran lain).
  - Selesai bila: Pengelola mengunggah berkas CSV/XLSX, melihat pratinjau dan galat per baris sebelum menyimpan, serta dapat mengunduh data ekspor yang aman.
  - Uji: Tes unit sanitasi formula CSV dan validasi per baris, tes integrasi impor atomik, serta uji alur pratinjau di web.
- [ ] **T2d.6 Riwayat perubahan (audit trail) yang bisa dibaca di antarmuka**
  - Scope teknis: Endpoint tRPC `auditLog.list` dengan paginasi cursor, filter entitas (`room|contract|invoice|payment|ticket|rule`), aktor, dan rentang tanggal; komponen web pemirsa diff nilai sebelum-sesudah yang mudah dibaca dalam Bahasa Indonesia.
  - Aturan bisnis & kasus tepi: Mengikuti `T1.4`, tabel `audit_logs` tetap append-only (dilindungi trigger DB); hanya `Pemilik` (dan `Pengelola` untuk entitas operasional yang diizinkan) yang dapat melihat log audit organisasinya (`403` untuk peran lain).
  - Selesai bila: Pemilik dapat menelusuri, memfilter, dan membaca rincian perubahan sebelum-sesudah untuk setiap aksi sensitif langsung dari antarmuka web.
  - Uji: Tes integrasi paginasi dan filter `auditLog.list`, verifikasi RBAC, serta uji komponen tampilan diff.
- [ ] **T2d.7 Dua bahasa (Indonesia, Inggris), tema terang dan gelap, dan WCAG 2.2 AA**
  - Scope teknis: Kamus i18n terstruktur (`id`, `en`) di `packages/shared`, `web`, dan `mobile` dengan pengalih bahasa tersimpan di preferensi pengguna; token tema terang/gelap (`light|dark|system`); audit komponen untuk kontras warna >= 4.5:1, focus ring terlihat, label ARIA, dan ukuran sentuh >= 44pt.
  - Aturan bisnis & kasus tepi: Pergantian bahasa dan tema tidak menyebabkan kedipan (FOUC) atau hilangnya state formulir yang sedang diisi; teks antarmuka dipisahkan dari kode.
  - Selesai bila: Seluruh alur inti dapat dijalankan dalam bahasa Indonesia dan Inggris pada tema terang maupun gelap, serta lolos pemeriksaan aksesibilitas otomatis tanpa pelanggaran berat.
  - Uji: Tes unit kelengkapan kunci terjemahan (`id` vs `en`), serta pemeriksaan kontras dan aksesibilitas otomatis pada halaman inti.
- [ ] **T2d.8 API publik dengan kunci API dan webhook keluar bertanda tangan**
  - Scope teknis: Tabel `api_keys` (`organization_id`, `name`, `key_prefix`, `key_hash` SHA-256, `scopes`, `last_used_at`, `revoked_at`) dan `webhook_endpoints` (`url`, `secret_hash`, `events`, `is_active`) beserta `webhook_deliveries`; middleware REST API publik `/api/v1/*` (`Authorization: Bearer <key>`); worker `pg-boss` pengirim webhook bertanda tangan HMAC-SHA256 (`X-KostTertib-Signature`) dengan retry.
  - Aturan bisnis & kasus tepi: Kunci API penuh hanya ditampilkan sekali saat pembuatan dan tidak disimpan plaintext; pencabutan kunci berlaku seketika; URL webhook wajib HTTPS dan memblokir IP privat/loopback (proteksi SSRF); hanya `Pemilik` yang dapat mengelola kunci API dan webhook (`403` untuk peran lain).
  - Selesai bila: Pemilik membuat kunci API dan endpoint webhook, memanggil `/api/v1/rooms` atau `/api/v1/invoices`, dan menerima webhook bertanda tangan yang valid saat kejadian terjadi.
  - Uji: Tes integrasi autentikasi/pencabutan kunci API, proteksi SSRF URL webhook, verifikasi HMAC-SHA256 dan retry pengiriman, serta tes RBAC.
- [ ] **T2d.9 Paket langganan dan penagihan (sandbox) untuk versi layanan terkelola**
  - Scope teknis: Tabel `subscription_plans` (`code`, `max_rooms`, `max_properties`, `features` JSONB, `monthly_price`) dan `organization_subscriptions` (`organization_id`, `plan_id`, `status` enum `trial|active|past_due|canceled`, `current_period_end`); middleware enforcement kuota kamar/properti saat membuat entitas baru; halaman web manajemen paket dan checkout sandbox.
  - Aturan bisnis & kasus tepi: Penambahan kamar/properti melebihi kuota paket ditolak (`402`/`403`) dengan pesan upgrade jelas; downgrade ditolak jika jumlah kamar aktif saat ini melebihi batas paket target (`409`); status `past_due` memberi masa tenggang baca-saja sebelum memblokir pembuatan tagihan baru.
  - Selesai bila: Organisasi dapat melihat paket, melakukan upgrade/perpanjangan di sandbox, dan batas kuota paket teruji ditegakkan di server.
  - Uji: Tes integrasi enforcement batas kamar/properti, alur aktivasi langganan lewat webhook sandbox, dan penolakan downgrade melebihi kapasitas.
- [x] **T2d.10 Hak pengguna atas datanya: ekspor dan hapus akun sesuai UU Pelindungan Data Pribadi (UU PDP)**
  - Scope teknis: Endpoint `privacy.exportMyData` (menghasilkan arsip JSON/ZIP berisi profil, kontrak, tagihan, pembayaran, dan tiket milik pengguna via job `pg-boss` + tautan unduh kedaluwarsa); endpoint `privacy.requestAccountDeletion` (verifikasi kata sandi, anonimisasi PII `name`, `email`, `phone` menjadi token anonim tanpa merusak integritas buku besar keuangan/log audit).
  - Aturan bisnis & kasus tepi: Penghapusan akun `Pemilik` tunggal yang masih memiliki kontrak aktif atau tagihan terbuka ditolak sampai kepemilikan dialihkan atau kos ditutup (`409`); data transaksi keuangan tetap utuh secara akuntansi namun PII-nya dianonimkan; aksi ekspor dan hapus akun dicatat di log audit.
  - Selesai bila: Pengguna dapat mengunduh seluruh data pribadinya dan menghapus/menganonimkan akunnya sendiri sesuai UU PDP tanpa merusak integritas relasi keuangan kos.
  - Uji: Tes integrasi isi paket ekspor data (tidak memuat data pengguna lain), alur anonimisasi PII, dan penolakan hapus akun pemilik yang masih aktif.
  - Bukti (2026-12-08): Menu "Data saya": unduh salinan data (JSON) dan hapus akun, keduanya dengan verifikasi ulang kata sandi; semua permintaan dicatat di `privacy_requests` dan terlihat oleh pemilik. Unduhan langsung (tanpa job `pg-boss` dan tautan kedaluwarsa seperti di rincian awal). Anonimisasi mempertahankan tagihan, pembayaran, bukti bayar, perjanjian bertanda tangan, dan log audit; foto keluhan dihapus. `web/src/server/privacy.test.ts` (6). Dasar dan lama retensi belum ditetapkan ahli hukum; permintaan lewat aplikasi mobile belum ada.
- [x] **T2d.11 Halaman status dan pemeriksaan kesehatan layanan**
  - Scope teknis: Endpoint `/api/health` (cek koneksi PostgreSQL, status antrean `pg-boss`, dan status adaptor eksternal yang aktif); halaman publik `/status` yang menampilkan status komponen (`operational|degraded|down`) serta waktu pemeriksaan terakhir tanpa membocorkan detail infrastruktur internal.
  - Aturan bisnis & kasus tepi: Endpoint `/api/health` mengembalikan HTTP `200` jika DB dan worker sehat, serta `503` jika DB tidak terjangkau; kegagalan integrasi opsional (mis. WhatsApp/AI mati) menandai komponen tersebut `degraded` tanpa menjatuhkan status aplikasi inti; respons di-cache singkat (10–30 detik).
  - Selesai bila: Pemantau eksternal dapat memeriksa `/api/health` dan pengguna dapat melihat status layanan secara real-time di `/status`.
  - Uji: Tes integrasi `/api/health` pada kondisi sehat, DB gagal (`503`), dan adaptor opsional mati (`degraded`).
  - Dikerjakan lebih awal dari urutan fase (2026-12-08): verifikasi deployment dan pemantauan memerlukannya, dan tidak bergantung pada tugas lain.
  - Bukti: `web/src/server/health.test.ts` (6). Diuji pada build produksi lokal: server dan worker hidup `operational` 200; worker dihentikan `degraded` 200; basis data tidak terjangkau `down` 503 tanpa detail internal. Cache 15 detik. Integrasi yang dimatikan lewat konfigurasi tidak ditampilkan; status Midtrans hanya memeriksa konfigurasi, tidak memanggil layanannya. Butuh migrasi `0005` dan worker yang dijalankan ulang.

- [ ] **T2d.12 Halaman depan publik, tampilan baru, dan SEO** (permintaan pemilik 2026-12-08)
  - Hasil: Halaman depan di `/` untuk pengunjung belum masuk, tema warna baru di web (referensi desain dari pemilik: hero gelap berfoto, kartu, aksen oranye), foto ilustrasi daring, metadata, Open Graph, data terstruktur, `robots.txt`, `sitemap.xml`, dan ikon.
  - Aturan: hanya mengklaim fitur yang sudah ada; tanpa testimoni, angka, atau daftar kos karangan; halaman di balik masuk tidak diindeks.
  - Selesai bila: Tes metadata lulus, halaman tampil benar di lebar 360px dan desktop tanpa galat konsol, kontras teks memenuhi WCAG AA, dan pemilik menyetujui tampilannya.
  - Status (2026-12-08): dikerjakan, TIDAK dicentang sampai pemilik menyetujui tampilan. Desain menggabungkan 10 referensi pemilik tanpa meniru testimoni, ulasan, logo klien, atau angka pemakaian. Bukti: `web/src/app/seo.test.ts` (6); Chrome headless pada build produksi lokal, terang dan gelap, 360px dan 1280px: tanpa gulir samping, semua foto termuat, pemeriksaan kontras tanpa temuan, tanpa galat konsol. Pemeriksaan kontras tidak menilai teks di atas foto hero. Foto dimuat dari images.unsplash.com. Belum: dirilis ke produksi, Lighthouse, dan pendaftaran di Google Search Console.

- [ ] **T2d.13 Masuk dengan Google di web** (permintaan pemilik 2026-12-11; Facebook ditunda)
  - Hasil: Tombol "Masuk dengan Google" di `/login` memakai Google Identity Services; ID token dikirim ke server action yang memanggil `socialSignIn` yang sama dengan mobile (verifikasi tanda tangan, `aud`, `nonce`, tautan akun aman), lalu menyetel cookie sesi. Tombol hanya tampil bila `GOOGLE_SIGNIN_ENABLED` dan ID klien ada.
  - Aturan: kebijakan T3.1c tidak berubah. Pemilik, pengelola, dan teknisi tidak bisa masuk lewat Google (tetap email dan kata sandi); akun baru hanya sebagai calon penghuni dengan kode kos. Facebook tidak dibuat dan tidak ada tombolnya.
  - Selesai bila: Tes komponen tombol (mati, muat skrip, nonce, panggilan balik) dan tes server action lulus dengan adaptor tiruan; masuk sungguhan dicoba dengan ID klien Google milik pemilik (bila belum, tandai belum terbukti).
  - Status (2026-12-11): dikerjakan, TIDAK dicentang karena belum dicoba dengan ID klien Google sungguhan. Bukti: `web/src/components/GoogleSignIn.test.tsx` (4: ID klien dan nonce acak 32 heks, token dan nonce yang sama dikirim ke server bersama kode kos, galat server tampil, tanpa token tidak memanggil server, skrip gagal dimuat mengarahkan ke email dan kata sandi) dan `web/src/app/login/actions.test.ts` (4, adaptor tiruan berkunci lokal: penghuni masuk dan cookie disetel; pemilik dan pengelola ditolak tanpa cookie; token, nonce, dan input salah menjadi galat umum; dibatasi laju; akun baru butuh kode kos yang benar). `pnpm check`, `pnpm test` (web 430), `pnpm build` lulus. Aksi `googleLoginAction` memakai `socialSignIn` yang sama dengan mobile. Tombol hanya tampil bila `GOOGLE_SIGNIN_ENABLED=true` dan `GOOGLE_CLIENT_IDS` terisi; butuh ID klien jenis "Web" dengan asal JavaScript yang sah di Google Cloud. Belum terbukti: masuk dengan Google sungguhan, tampilan tombol di peramban, dan adaptor JWKS nyata ke Google. Facebook: tombolnya tampil di `/login` tetapi belum berfungsi; diklik, ia hanya menampilkan "sedang dikembangkan, hadir di versi 2" (`SocialButtons.test.tsx`). Bila `GOOGLE_SIGNIN_ENABLED=true` tetapi `GOOGLE_CLIENT_IDS` kosong, tombol Google tampil dengan pesan "ID klien belum diisi" saat diklik.
- [ ] **T2d.14 Mode demo dengan reset data tiap 24 jam, tanpa cadangan** (permintaan pemilik 2026-12-11)
  - Hasil: `DEMO_MODE=true` menampilkan "Coba demo" di `/login` (masuk sebagai pemilik, pengelola, teknisi, atau penghuni demo tanpa kata sandi), spanduk "data direset tiap hari pukul 03.00 WIB", dan job worker yang mengosongkan semua tabel aplikasi, menghapus unggahan, lalu mengisi ulang data demo fiktif. Data tidak dicadangkan.
  - Aturan: satu pemesan per instalasi, jadi reset berlaku untuk seluruh instalasi demo, bukan per pengguna (per pengguna berarti multi-tenant dan dilarang). Instalasi demo adalah instalasi terpisah dengan basis datanya sendiri; `DEMO_MODE` tidak boleh dinyalakan pada instalasi berisi data sungguhan. Masuk demo dan reset menolak bekerja bila `DEMO_MODE` mati. `DEMO_MODE` menolak start bersama `MIDTRANS_ENABLED` atau `WHATSAPP_ENABLED`. Tanggal data demo dihitung dari hari ini agar tidak basi.
  - Selesai bila: Tes reset (data pengguna hilang, data demo kembali, unggahan terhapus, menolak saat mati), tes masuk demo (hanya akun demo, menolak saat mati), dan tes env lulus.
  - Status (2026-12-11): dikerjakan, TIDAK dicentang karena belum dicoba di peramban dan belum dijalankan sebagai instalasi demo sungguhan di VPS. Bukti: `web/src/server/demo.test.ts` (6): masuk demo dan reset menolak bila `DEMO_MODE` mati; masuk demo hanya untuk empat akun demo; reset mengosongkan seluruh basis data (termasuk organisasi lain), menghapus folder unggahan berberkas uuid (folder lain dibiarkan), memulihkan data demo, dan pelindung append-only `audit_logs` menyala lagi; tanggal data demo mengikuti hari ini; `DEMO_MODE` ditolak bersama `MIDTRANS_ENABLED`/`WHATSAPP_ENABLED`. `pnpm check`, `pnpm test` (web 430), dan `pnpm build` lulus. Reset memakai satu transaksi; pemicu `audit_logs_no_truncate` dimatikan hanya di dalamnya. Job `reset-demo` (pg-boss, `0 3 * * *` WIB) hanya dijadwalkan bila `DEMO_MODE`, dan belum pernah dijalankan oleh worker sungguhan. Seed kini fungsi `seedDemo` dengan tanggal relatif (sebelumnya tetap sampai 2026-12-31). Batas: sesi pengunjung ikut terhapus saat reset; pengunjung bisa mengubah atau menghapus data demo selama 24 jam; satu instalasi demo untuk semua pengunjung, bukan data per pengunjung.

- [ ] **T2d.15 Seluruh dashboard memakai komponen shadcn/ui** (permintaan pemilik 2026-12-11)
  - Hasil: Semua halaman `(app)` dan komponen kliennya memakai komponen shadcn/ui dan token desain yang sama, tanpa kelas CSS lama. Halaman publik tidak berubah.
  - Aturan: logika bisnis, aksi server, dan izin tidak berubah; dependensi baru dicatat di `docs/stack.md`.
  - Selesai bila: `pnpm check`, `pnpm test`, `pnpm build` lulus, halaman diperiksa di peramban pada 360 sampai 1440 px terang dan gelap, dan alur utama punya tes yang bisa diulang.
  - Status (2026-12-11): migrasi selesai dan diperiksa di Chrome; TIDAK dicentang karena skrip uji peramban belum ada di repositori. Rincian per route, hasil, dan yang belum: [migrasi-shadcn.md](migrasi-shadcn.md).

## Fase 3: aplikasi mobile (React Native (Expo))

- [ ] **T3.1 Kerangka aplikasi**
  - Hasil: Navigasi, tema terang/gelap/ikut perangkat di Pengaturan, penyimpanan token aman, klien API dari kontrak.
  - Selesai bila: Masuk, keluar, dan kembali membuka aplikasi mempertahankan sesi; tema tersimpan.
  - Status: sebagian. Ada: navigasi (expo-router), tema terang/gelap/ikut perangkat tersimpan (AsyncStorage), token di SecureStore, klien tRPC bertipe dengan pembaruan token otomatis; logika sesi dan tema diuji (`mobile/src/**/*.test.ts`), bundel Metro sukses. Belum: dijalankan di simulator/perangkat, jadi "kembali membuka aplikasi mempertahankan sesi" baru terbukti pada logika, bukan pada perangkat.
  - Status (2026-12-09): tampilan baru (Beranda, navigasi mengambang, tema sama dengan web). Dijalankan di iOS Simulator (iPhone 17 Pro, build dev) terhadap server lokal berisi data demo: perkenalan, masuk, Beranda, Tagihan, Keluhan, Akun, dan Beranda mode gelap tampil dengan data server. Masuk dilakukan lewat kode tur sementara, bukan dengan mengetik di layar. Belum: Android, perangkat asli, unggah foto, rincian tagihan saat diketuk, dan fitur terbaru (serah terima, pemesanan, kontrak digital, data pribadi).
- [x] **T3.1a Splash dan layar perkenalan**
  - Hasil: Splash bermerek dan 3 slide perkenalan (lihat [autentikasi-mobile.md](autentikasi-mobile.md)), dengan Lewati, Mulai, dan pembukaan ulang dari Pengaturan.
  - Selesai bila: Perkenalan hanya tampil pada pembukaan pertama; splash tidak berkedip putih pada mode gelap; tes komponen dan uji alur lulus; dicoba di simulator atau perangkat.
  - Status: selesai pada cakupan yang diuji. Bukti tes: `pnpm --filter @kosttertib/mobile test` (28 lulus; `flow.test.ts` = uji alur splash-perkenalan-masuk-beranda dan perkenalan hanya sekali; `screens.test.tsx` = tes komponen), `pnpm check`, CI hijau. Bukti simulator (iPhone 17 Pro, iOS 26.5, build dev via `expo run:ios`): 3 slide tampil dengan teks dan SVG yang benar (terang), Lanjut dan Mulai membuka layar masuk; buka ulang aplikasi langsung ke layar masuk tanpa perkenalan (flag tersimpan, bertahan juga setelah pasang ulang); splash bawaan mode gelap berlatar `#0B1A16` dengan logo, mode terang `#F4FBF8`, tanpa kedipan putih. Temuan dan perbaikan: tanpa `image`, template splash memakai warna sistem (putih/hitam), diperbaiki di 12abc4c. Tidak terbukti di perangkat: tombol Lewati dan pembukaan ulang dari Pengaturan (hanya lewat tes; Pengaturan butuh sesi masuk, server tidak dijalankan), serta tampilan splash dalam build rilis (yang diuji build dev; layar "Bundling" di atas splash hanya ada di build dev).
- [ ] **T3.1b Alur masuk, daftar, OTP, dan pemulihan kata sandi**
  - Hasil: Layar masuk dan daftar dengan identitas aplikasi, OTP bila dipakai, lupa dan ubah kata sandi, serta biometrik opsional.
  - Selesai bila: Semua keadaan (kosong, memuat, galat, sah) teruji; galat tidak membocorkan keberadaan akun; sesi pulih tanpa kilatan layar masuk; dicoba di simulator atau perangkat.
  - Status: sebagian, TIDAK dicentang. Tersambung ke server dan teruji komponen: masuk (galat kredensial selalu satu pesan), daftar (kode kos, kekuatan kata sandi, persetujuan syarat; galat selain kode kos/validasi disamarkan), lupa dan atur ulang kata sandi, ubah kata sandi di Pengaturan. Kontras diuji: teks putih di `#0CA678` hanya 3,12:1, jadi isi tombol memakai teks `#0B1A16` (5,74:1) dan teks aksen di latar terang memakai `#087F5B` (4,77:1). **Belum tersambung**: masuk lewat kode kamar/tautan undangan dan OTP (server belum punya alurnya; layar ada dan ditandai "Belum tersambung", tombolnya nonaktif); pengiriman email atur ulang kata sandi (menunggu adaptor email); biometrik (belum dibuat). Dicoba di simulator: layar masuk dan daftar tampil benar di mode terang dan gelap (tab, label, tampil/sembunyikan kata sandi, kotak syarat, tombol nonaktif, tautan lupa sandi dan kode kamar bertanda belum tersambung). Belum: masuk sampai beranda dan pemulihan sesi tanpa kilatan di perangkat (server tidak dijalankan), papan ketik layar tidak diuji (simulator memakai papan ketik perangkat keras; yang terlihat hanya isi bergeser ke atas saat fokus), ukuran teks besar, "kurangi animasi", layar lupa sandi dan ubah sandi di perangkat. Catatan visual: latar isian mode gelap masih abu-abu hangat (`card`), belum selaras dengan hijau gelap.
- [ ] **T3.1c Masuk dengan Google dan Apple**
  - Hasil: Tombol dan alur masuk sosial sesuai kebijakan di [autentikasi-mobile.md](autentikasi-mobile.md), verifikasi ID token di server, penautan akun aman, saklar mati, dan adapter tiruan untuk tes.
  - Selesai bila: Tes verifikasi token dan penautan lulus dengan adapter tiruan; peran staf tidak bisa dibuat lewat masuk sosial; masuk sungguhan dicoba di perangkat dengan ID klien milik sendiri (bila belum, tandai belum terbukti).
  - Status: sebagian, TIDAK dicentang. Server: `auth.social` memverifikasi ID token (tanda tangan JWKS penyedia, `iss`, `aud` = ID klien dari `GOOGLE_CLIENT_IDS`/`APPLE_CLIENT_IDS`, `exp`, `nonce`; nonce Apple dalam bentuk SHA-256 diterima), menautkan lewat (penyedia, `sub`), menautkan ke akun lama hanya bila email terverifikasi dan sama serta perannya penghuni/calon penghuni, membuat akun baru hanya sebagai calon penghuni dengan kode kos, dan menolak staf (pemilik, pengelola, teknisi). Saklar `GOOGLE_SIGNIN_ENABLED`/`APPLE_SIGNIN_ENABLED` mati secara bawaan; tabel `social_identities` (migrasi 0003). Bukti: `web/src/server/social.test.ts` (12 lulus dengan adaptor tiruan berkunci lokal: token sah, kedaluwarsa, audiens salah, nonce salah, penerbit salah, saklar mati, akun baru, tautan ulang, email cocok, email belum terverifikasi, staf ditolak dan perannya tetap). Mobile: tombol Apple lalu Google berukuran sama dengan pemisah "atau" di layar masuk/daftar, tes komponen lulus. **Belum terbukti/belum tersambung:** SDK penyedia di perangkat belum dipasang (`unconfiguredSocialClient` menampilkan "belum tersedia"), karena ID klien Google dan konfigurasi Sign in with Apple milik pengguna belum ada; adaptor JWKS nyata belum pernah dicoba ke Google/Apple; melepas tautan di Pengaturan belum dibuat.
- [ ] **T3.2 Penghuni melihat tagihan dan membayar QRIS**
  - Scope teknis: Layar daftar dan detail tagihan di `mobile/` terhubung ke `invoice.list`/`getById`; integrasi tombol "Bayar QRIS" ke `payment.createQrisIntent` (`T2c.1`/`T4.2`) yang menampilkan kode QR, nominal, batas waktu, polling/WS status pelunasan, serta jalur cadangan unggah bukti manual (`T2.4`).
  - Aturan bisnis & kasus tepi: Penghuni hanya melihat tagihan miliknya; tombol bayar QRIS nonaktif jika status sudah `paid` atau `MIDTRANS_ENABLED=false` (mengarahkan ke unggah bukti); state memuat, kosong, dan galat jaringan ditangani dengan tombol coba lagi.
  - Selesai bila: Berjalan di Android dan iOS (atau platform yang dituju), penghuni melihat rincian tagihan hingga pembayaran QRIS sandbox terkonfirmasi, dengan tes komponen dan satu uji alur.
  - Uji: Tes komponen layar tagihan dan QRIS (memuat/kosong/galat/lunas), uji alur bayar dengan adaptor tiruan, serta uji di simulator/perangkat.
  - Status (2026-12-09): sebagian. Layar daftar tagihan, unggah bukti, dan QRIS simulasi ada. Belum: QRIS penyedia nyata, tes komponen layar, tombol diketuk di simulator, Android.
- [ ] **T3.3 Ajukan tiket keluhan dengan foto**
  - Scope teknis: Layar buat tiket (`expo-image-picker` kamera/galeri, kompresi gambar sebelum unggah ke `/api/upload`, pilihan kategori dan prioritas) dan layar daftar/detail tiket penghuni (`ticket.create`, `ticket.list`) dengan badge status.
  - Aturan bisnis & kasus tepi: Maksimal 3 foto per tiket (terkompresi <= 2 MB/foto, format JPG/PNG/WebP); izin kamera/galeri diminta saat dibutuhkan dengan penjelasan jika ditolak; jika sinyal hilang, tiket dan referensi foto lokal masuk antrean luring (`T3.5`).
  - Selesai bila: Berjalan di Android dan iOS (atau platform yang dituju), penghuni dapat melampirkan foto dan memantau status tiket, dengan tes komponen dan satu uji alur.
  - Uji: Tes komponen form tiket dan unggah foto (termasuk izin ditolak dan gagal unggah), uji alur buat tiket hingga tampil di daftar, serta uji di simulator/perangkat.
  - Status: sebagian. Layar buat tiket dengan foto (pilih foto, unggah ke /api/upload, daftar tiket) ada dan terperiksa tipe. Belum: tes komponen, uji alur, dan dijalankan di perangkat.
- [ ] **T3.4 Pengelola menandai tiket selesai dari lokasi**
  - Scope teknis: Layar daftar tugas lapangan untuk `Pengelola` dan `Teknisi` (filter status `open|in_progress`, detail kamar/lantai), aksi ubah status (`Mulai Kerjakan` -> `Tandai Selesai`) dengan unggah foto bukti perbaikan dan catatan ke `ticket.updateStatus`.
  - Aturan bisnis & kasus tepi: `Teknisi` hanya melihat dan menyelesaikan tiket yang ditugaskan kepadanya; `Penghuni` tidak melihat layar/aksi penyelesaian ini; penandaan `resolved` mewajibkan catatan singkat atau foto bukti; transisi status ilegal ditolak server (`409`).
  - Selesai bila: Berjalan di Android dan iOS (atau platform yang dituju), pengelola/teknisi dapat menyelesaikan tiket dari lokasi dengan foto bukti, dengan tes komponen dan satu uji alur.
  - Uji: Tes komponen layar tugas lapangan (`Pengelola` vs `Teknisi`), uji alur penyelesaian tiket berfoto, dan uji penolakan status ilegal.
- [ ] **T3.5 Luring dan sinkronisasi**
  - Scope teknis: Penyimpanan lokal (`AsyncStorage`/SQLite lokal) untuk cache baca tagihan terakhir dan kontrak aktif; antrean mutasi luring (`offline_queue`) khusus pembuatan tiket baru beserta URI foto lokal; listener koneksi jaringan yang menyinkronkan antrean otomatis dengan kunci idempoten saat online kembali.
  - Aturan bisnis & kasus tepi: Aksi sensitif keuangan (konfirmasi bayar, QRIS, ubah kontrak) dilarang saat luring dengan pesan jelas; tiket yang mengantre diberi label "Menunggu koneksi" dan tidak dikirim ganda saat rekoneksi; jika foto lokal hilang sebelum sinkronisasi, pengguna diminta memilih ulang.
  - Selesai bila: Skenario mode pesawat diuji: tagihan terakhir dan kontrak tetap terbaca, tiket baru mengantre lalu otomatis terkirim saat online, dan aksi yang tidak boleh luring ditolak dengan pesan jelas.
  - Uji: Tes unit `offline_queue` (idempoten, urutan FIFO, retry gagal) dan uji alur mode pesawat di simulator/perangkat.
- [ ] **T3.6 Notifikasi push**
  - Hasil: Pendaftaran token perangkat, pengiriman dari server, dan preferensi per pengguna.
  - Selesai bila: Notifikasi sampai di perangkat nyata; pengguna bisa mematikan tiap jenis.
  - Status (2026-12-09): belum. Server hanya punya push simulasi; aplikasi belum meminta izin atau mendaftarkan token perangkat (butuh `expo-notifications` dan kredensial FCM/APNs).
- [ ] **T3.7 Build rilis**
  - Hasil: Build rilis bertanda tangan, ikon, nama, dan izin yang diperlukan saja.
  - Selesai bila: Berkas rilis terpasang di perangkat nyata dan lolos pemeriksaan tidak ada kunci rahasia di dalam paket.

- [ ] **T3.8 Fitur lengkap dan layar per peran di mobile** (permintaan pemilik 2026-12-09)
  - Selesai bila: semua fitur web yang relevan tersedia sesuai matriks izin, lulus uji alur di simulator/perangkat, dan build rilis Android/iOS dibuat.
  - Status (2026-12-09): sebagian. Ada: menu, tab, dan Beranda menurut peran; serah terima (lihat, setujui, pemilik memaksa potongan); kontrak digital (baca, tanda tangan, batalkan draf); pemesanan (pesan, uang muka, batal); pembayaran (riwayat, konfirmasi/tolak); status keluhan; unduh dan hapus data. Bukti: tes logika dan komponen; `features/integration.test.ts` (3) terhadap server lokal; layar tiap peran dilihat di iOS Simulator. Tindakan dari layar belum diketuk langsung di simulator.
  - Tambahan (2026-12-09): periksa kamar berfoto dan melihat foto; unggah bukti bayar (foto) dan alasan penolakan; daftar tunggu; QRIS simulasi. `features/integration.test.ts` (6) lulus terhadap server lokal; layar serah terima dilihat di iOS Simulator. Formulir periksa kamar, unggah bukti, QRIS, kamera, dan galeri belum diketuk di simulator.
  - Belum: membuat draf kontrak, jadikan pemesanan kontrak, unduh PDF; bukti berupa PDF; push ke perangkat; kelola kamar, penghuni, tagihan, laporan, pengaturan untuk pemilik/pengelola; mode luring; Android; build rilis.

## Fase 4: integrasi pihak ketiga

Setiap integrasi memakai pola yang sama: antarmuka internal, adaptor nyata, adaptor tiruan untuk tes, saklar konfigurasi, dan penanganan kegagalan.

- [ ] **T4.1 WhatsApp Business Cloud API**
  - Hasil: Adaptor untuk: pengiriman pengingat dan notifikasi ke pelanggan. Termasuk verifikasi tanda tangan webhook (bila ada), kunci idempoten, batas waktu, percobaan ulang, dan pencatatan.
  - Selesai bila: Tes memakai adaptor tiruan; satu uji manual dengan sandbox atau tier gratis tercatat; mematikan integrasi lewat konfigurasi tidak merusak aplikasi inti.
  - Status: sebagian. Ada port, adaptor Cloud API, adaptor tiruan, saklar `WHATSAPP_ENABLED` (mati bawaan), percobaan ulang dengan jeda, batas waktu, kunci idempoten pengingat, dan job harian; teruji dengan tiruan (`integrations.test.ts`). Belum: uji manual ke sandbox/tier gratis, verifikasi webhook masuk WhatsApp.
- [ ] **T4.2 Midtrans (sandbox)**
  - Hasil: Adaptor untuk: pembayaran online: qris, transfer virtual account, e-wallet. Termasuk verifikasi tanda tangan webhook (bila ada), kunci idempoten, batas waktu, percobaan ulang, dan pencatatan.
  - Selesai bila: Tes memakai adaptor tiruan; satu uji manual dengan sandbox atau tier gratis tercatat; mematikan integrasi lewat konfigurasi tidak merusak aplikasi inti.
  - Status: sebagian. Ada port, adaptor Core API QRIS, tiruan, saklar `MIDTRANS_ENABLED` (mati bawaan), webhook `/api/webhooks/midtrans` dengan verifikasi tanda tangan SHA512 dan idempoten; teruji dengan tiruan, termasuk webhook paralel. Belum: uji manual sandbox, layar QRIS di mobile/web, penanganan expire/refund.
- [ ] **T4.3 Xendit (sandbox)**
  - Hasil: Adaptor untuk: alternatif pembayaran dan pencairan. Termasuk verifikasi tanda tangan webhook (bila ada), kunci idempoten, batas waktu, percobaan ulang, dan pencatatan.
  - Selesai bila: Tes memakai adaptor tiruan; satu uji manual dengan sandbox atau tier gratis tercatat; mematikan integrasi lewat konfigurasi tidak merusak aplikasi inti.
- [ ] **T4.4 SMTP / Resend**
  - Hasil: Adaptor untuk: email verifikasi, reset kata sandi, dan laporan. Termasuk verifikasi tanda tangan webhook (bila ada), kunci idempoten, batas waktu, percobaan ulang, dan pencatatan.
  - Selesai bila: Tes memakai adaptor tiruan; satu uji manual dengan sandbox atau tier gratis tercatat; mematikan integrasi lewat konfigurasi tidak merusak aplikasi inti.
  - Status (2026-12-08): sebagian. Adaptor SMTP untuk atur ulang kata sandi, diuji dengan server SMTP tiruan (`mail.test.ts`) dan uji browser. Belum: uji ke penyedia nyata, verifikasi email, laporan.

- [ ] **T4.5 Cloudflare R2 / S3**
  - Hasil: Adaptor untuk: penyimpanan foto dan dokumen privat dengan tautan bertanda tangan. Termasuk verifikasi tanda tangan webhook (bila ada), kunci idempoten, batas waktu, percobaan ulang, dan pencatatan.
  - Selesai bila: Tes memakai adaptor tiruan; satu uji manual dengan sandbox atau tier gratis tercatat; mematikan integrasi lewat konfigurasi tidak merusak aplikasi inti.
- [ ] **T4.6 Firebase Cloud Messaging**
  - Hasil: Adaptor untuk: notifikasi push ke aplikasi mobile. Termasuk verifikasi tanda tangan webhook (bila ada), kunci idempoten, batas waktu, percobaan ulang, dan pencatatan.
  - Selesai bila: Tes memakai adaptor tiruan; satu uji manual dengan sandbox atau tier gratis tercatat; mematikan integrasi lewat konfigurasi tidak merusak aplikasi inti.

## Fase 5: fitur AI

Semua fitur AI lewat satu modul (`ai/`) dan mengikuti [ai.md](ai.md): keluaran divalidasi skema, ada jalur tanpa AI, cache, batas pemakaian, dan data pribadi disamarkan.

- [ ] **T5.1 Modul AI bersama**
  - Hasil: Klien Gemini tipis, pembatas laju per pengguna dan global, cache hasil, penyamaran data pribadi, dan saklar `AI_ENABLED`.
  - Selesai bila: Tes dengan penyedia tiruan: saat kuota habis atau AI mati, fitur jatuh ke jalur manual tanpa galat.
- [ ] **T5.2 Draf pesan penagihan**
  - Scope teknis: Prompt terstruktur dan skema keluaran JSON Zod (`{ message, tone }`) di `web/src/server/ai/billingDraft.ts`; masukan ke Gemini hanya memakai ringkasan teranonimkan (keterlambatan hari, rentang tunggakan, riwayat telat tanpa nama/telepon/alamat); komponen UI "Buat Draf AI" di dialog penagihan dengan lencana "Saran AI — tinjau sebelum kirim" dan opsi edit manual.
  - Aturan bisnis & kasus tepi: AI tidak pernah mengirim pesan otomatis tanpa persetujuan `Pengelola`/`Pemilik`; jika `AI_ENABLED=false`, kuota habis, atau keluaran gagal validasi Zod, sistem otomatis jatuh ke template pesan baku (jalur tanpa AI); hasil di-cache per `(invoice_id, bucket_hari_telat)`.
  - Selesai bila: Kumpulan contoh uji (normal, telat berulang, dan prompt injection di catatan tagihan yang harus ditolak) lulus dengan penyedia tiruan; evaluasi kualitas manual atas contoh nyata dicatat.
  - Uji: Tes unit penyamaran PII sebelum panggilan model, tes validasi skema dan fallback jalur manual dengan penyedia tiruan, serta uji komponen tombol draf di web.
- [ ] **T5.3 Klasifikasi keluhan**
  - Scope teknis: Prompt multimodal (teks keluhan + foto opsional) dan skema keluaran JSON Zod (`{ category, urgency, suggestedAction }`) di `web/src/server/ai/ticketClassifier.ts`; dipanggil non-blocking saat tiket dibuat atau lewat tombol saran untuk `Pengelola`.
  - Aturan bisnis & kasus tepi: Klasifikasi AI hanya mengisi saran kategori/urgensi yang dapat diubah pengelola; data pribadi penghuni disamarkan dari teks sebelum dikirim ke Gemini; jika AI mati atau gagal, tiket tetap tersimpan dengan kategori/urgensi manual.
  - Selesai bila: Kumpulan contoh uji (bocor atap + foto, korsleting listrik, teks ambigu, dan teks manipulatif) lulus dengan penyedia tiruan; evaluasi kualitas manual atas contoh nyata dicatat.
  - Uji: Tes unit skema klasifikasi dan sanitasi PII, tes jalur cadangan manual saat penyedia tiruan gagal/timeout, serta tes integrasi pembuatan tiket.
- [ ] **T5.4 Ringkasan bulanan**
  - Scope teknis: Agregasi metrik anonim di server (persentase okupansi, rasio tagihan lunas, jumlah tunggakan, top-3 kategori keluhan) lalu dikirim ke `web/src/server/ai/monthlySummary.ts` dengan skema JSON Zod (`{ highlights, risks, recommendations }`); ditampilkan di dasbor `Pemilik` dengan label "Ringkasan AI" dan cache per `(organization_id, period_month)`.
  - Aturan bisnis & kasus tepi: Hanya `Pemilik` yang dapat memicu/melihat ringkasan bulanan (`403` untuk peran lain); nama penghuni dan detail sensitif diagregasi sebelum masuk prompt; jika `AI_ENABLED=false` atau gagal, dasbor menampilkan kartu statistik deterministik tanpa narasi AI.
  - Selesai bila: Kumpulan contoh uji (bulan normal, tunggakan tinggi, bulan kosong) lulus dengan penyedia tiruan; evaluasi kualitas manual atas contoh nyata dicatat.
  - Uji: Tes unit agregasi tanpa PII dan validasi skema ringkasan, tes fallback kartu statistik deterministik, serta tes RBAC `Pemilik`.

## Fase 6: pengerasan

- [ ] **T6.1 Keamanan**
  - Hasil: Tinjauan terhadap daftar OWASP Top 10 dan OWASP MASVS (mobile): validasi input, injeksi, kontrol akses rusak, unggahan berkas, rahasia, dan CORS.
  - Selesai bila: Daftar periksa terisi dengan bukti; tidak ada temuan tinggi yang terbuka.
  - Status (2026-12-08): sebagian, TIDAK dicentang. Ringkasan di [keamanan.md](keamanan.md); rincian temuan disimpan di luar repositori. Belum selesai.

- [ ] **T6.2 Batas laju dan penyalahgunaan**
  - Hasil: Pembatasan laju pada masuk, pendaftaran, dan endpoint mahal.
  - Selesai bila: Tes beban kecil menunjukkan pembatasan bekerja dan layanan tetap responsif.
  - Status (2026-12-08): sebagian. Batas laju di nginx dan di aplikasi untuk autentikasi, halaman publik, dan ekspor data. Belum: uji beban.

- [ ] **T6.3 Cadangan dan pemulihan**
  - Hasil: Cadangan basis data terjadwal dan prosedur pemulihan tertulis.
  - Selesai bila: Pemulihan ke basis data kosong dicoba dan berhasil.
  - Status (2026-12-08): sebagian, TIDAK dicentang. `deploy/backup.sh`, `deploy/restore.sh`, dan timer systemd ada; prosedur di [deploy/README.md](../deploy/README.md). Pemulihan ke basis data kosong dicoba lokal (data dan riwayat migrasi kembali; basis data berisi dan berkas rusak ditolak). Timer cadangan aktif di server (02:00 WIB) dan satu cadangan lewat layanannya sukses. Uji pemulihan dari cadangan server lulus (2026-12-08) ke basis data sementara yang lalu dibuang; saat itu basis data produksi masih kosong, jadi ulangi setelah ada data. `rclone` terpasang. Belum: tujuan salinan di luar server.
- [ ] **T6.4 Observabilitas**
  - Hasil: Log terstruktur, pelacakan galat, dan pemeriksaan kesehatan (health check).
  - Selesai bila: Galat sengaja memunculkan peringatan yang bisa ditelusuri ke permintaannya.
  - Status (2026-12-08): sebagian. `deploy/monitor.sh` + timer (digladi lokal: gagal, pulih, kanal mati) dan `.github/workflows/pantau.yml`. Dipasang di server (2026-12-08, tiap 5 menit); simulasi gangguan terdeteksi. Belum: kanal peringatan (peringatan hanya di journal), pelacakan galat dengan ID permintaan.

- [ ] **T6.5 Performa dan aksesibilitas**
  - Hasil: Anggaran performa (waktu muat, ukuran) dan pemeriksaan aksesibilitas web dan mobile.
  - Selesai bila: Angka tercatat dan memenuhi anggaran; tidak ada pelanggaran aksesibilitas berat.

## Fase 7: rilis

- [ ] **T7.1 Penyebaran**
  - Hasil: Penyebaran otomatis ke lingkungan staging lalu produksi. Detail server dan alamat internal disimpan di luar repositori publik.
  - Selesai bila: Push ke cabang utama yang lolos CI menyebarkan ke staging; produksi lewat persetujuan.
  - Status (2026-12-08): sebagian, TIDAK dicentang. `deploy/` berisi skrip rilis (cadangan, migrasi, health check, kembali otomatis), rollback, unit systemd, nginx. Digladi lokal dengan pengganti systemctl: dua rilis, satu rilis rusak yang kembali otomatis, rollback manual. Terpasang di produksi (2026-12-08, `6f555ce`): DNS, SSL, nginx, systemd, migrasi; `/api/health` `operational`, rute terlindungi dialihkan ke masuk, API tanpa token 401, batas laju 429. Belum: staging, penyebaran otomatis dari CI, dan persetujuan produksi; alur masuk dan daftar di produksi belum dicoba (tidak membuat akun).
- [ ] **T7.2 Distribusi mobile**
  - Hasil: Jalur uji internal (TestFlight dan jalur uji Play Console) dan catatan rilis.
  - Selesai bila: Penguji di luar pengembang bisa memasang dan memakai aplikasi.
- [ ] **T7.3 Dokumentasi akhir**
  - Hasil: Tangkapan layar (data fiktif), README diperbarui dari 'rancangan' menjadi status sebenarnya, dan daftar yang belum selesai ditulis jujur.
  - Selesai bila: Setiap klaim di README bisa dibuktikan oleh tes atau tangkapan layar.

## Pertanyaan terbuka

- **Pasal kontrak** (`web/src/server/services/contract-document.ts`) perlu ditinjau orang yang paham hukum sewa sebelum dipakai dengan penyewa sungguhan; terutama potongan deposit sepihak, uang muka hangus, dan pengakhiran karena tunggakan.
- **Uang muka dibatalkan pihak kos.** Keputusan pemilik: batal setelah dibayar berarti hangus. Diterapkan untuk pembatalan oleh calon; bila pengelola yang membatalkan, ditandai wajib dikembalikan. Konfirmasi bila maksudnya hangus dalam semua kasus. Uang muka masih mengisi awal kolom deposit saat dijadikan kontrak.
- **Worker mati di `/api/health`.** Saat ini dilaporkan `degraded` dengan HTTP 200 karena aplikasi inti tetap jalan. Bila pemantau harus langsung berbunyi, ubah menjadi 503.

1. **Penyimpanan unggahan.** Bukti bayar dan foto tiket disimpan di disk lokal (`UPLOAD_DIR`, tidak ikut Git) sampai adaptor R2/S3 (T4.5). Perlu keputusan hosting sebelum produksi.
2. **Hari jatuh tempo dan denda.** Jatuh tempo dibatasi tanggal 1-28 (denda dan keringanan sudah ada, T2b.3). Tagihan bulan pertama tidak diprorata. Perlu konfirmasi aturan bisnis pemilik.
3. **Versi PostgreSQL.** Dev lokal memakai PostgreSQL 16 (yang terpasang), CI memakai 17 sesuai docs/stack.md. Tidak ada fitur khusus 17 yang dipakai.
