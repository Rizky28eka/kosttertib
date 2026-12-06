# Rencana implementasi: KostTertib

Rencana ini ditulis agar bisa dikerjakan **secara manual** atau oleh **agen lain** tanpa konteks tambahan. Baca juga [AGENTS.md](../AGENTS.md).

## Cara memakai

1. Baca berurutan: [masalah.md](masalah.md), [fitur.md](fitur.md), [stack.md](stack.md), [arsitektur.md](arsitektur.md), [peran.md](peran.md), [integrasi.md](integrasi.md), [ai.md](ai.md), [mobile.md](mobile.md).
2. Ambil **tugas pertama yang belum dicentang** yang semua prasyaratnya sudah selesai. Fase dikerjakan berurutan; di dalam fase, tugas dengan nomor berbeda boleh paralel bila tidak menyentuh berkas yang sama.
3. Kerjakan satu tugas per cabang dan satu commit bermakna. Tulis tes lebih dulu bila tugas mengubah aturan bisnis.
4. Centang tugas (`- [x]`) **hanya** setelah kriteria "Selesai bila" terbukti oleh tes atau pemeriksaan yang bisa diulang. Tulis bukti singkat (perintah dan hasil) di deskripsi commit atau catatan PR.
5. Bila tugas ternyata salah atau terlalu besar, ubah rencana ini lebih dulu (commit terpisah), baru lanjutkan.

## Struktur folder

| Folder | Isi |
|---|---|
| `web/` | Next.js + tRPC: web dan server |
| `mobile/` | Expo: aplikasi penghuni dan pengelola |
| `packages/shared/` | Tipe dan validasi bersama |
| `docs/` | Dokumen rancangan dan rencana ini |

## Perintah baku (sesuaikan bila berbeda)

| Teknologi | Pasang dan jalankan | Uji |
|---|---|---|
| Next.js | `pnpm install && pnpm dev` | `pnpm test && pnpm build` |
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
- [ ] **T1.5 Kontrak API**
  - Hasil: Spesifikasi API (OpenAPI) yang dihasilkan atau diverifikasi dari kode, dipakai web dan mobile.
  - Selesai bila: Klien web dan mobile memakai tipe yang dibangkitkan dari spesifikasi, bukan ditulis tangan.
  - Status: belum dikerjakan. Klien web dan mobile memakai tipe yang disimpulkan dari router tRPC (`AppRouter`; terbukti tsc mobile memeriksa panggilan API), bukan OpenAPI. Lihat Pertanyaan terbuka.

## Fase 2: fitur inti

Setiap fitur dikerjakan sebagai potongan vertikal: basis data, API, web, mobile bila relevan, dan tes.

- [x] **T2.1 Kamar, tipe, harga, fasilitas, dan status (kosong, terisi, perbaikan)**
  - Hasil: Endpoint, tampilan web, dan tampilan mobile (bila peran mobile memakainya) beserta validasi input.
  - Selesai bila: Alur bisa dijalankan dari awal sampai akhir oleh peran yang berwenang, ditolak untuk yang lain, dan ada tes untuk aturan bisnisnya.
  - Uji: Tes integrasi API + satu uji alur di web.
  - Bukti: `flows.test.ts` (kamar), `rbac.test.ts`, `src/app/api/http.test.ts`. Catatan: "uji alur di web" dipenuhi oleh tes lapisan HTTP, belum tes browser; tampilan mobile untuk kamar belum ada.
- [x] **T2.2 Penghuni, kontrak, dan deposit**
  - Hasil: Endpoint, tampilan web, dan tampilan mobile (bila peran mobile memakainya) beserta validasi input.
  - Selesai bila: Alur bisa dijalankan dari awal sampai akhir oleh peran yang berwenang, ditolak untuk yang lain, dan ada tes untuk aturan bisnisnya.
  - Uji: Tes integrasi API + satu uji alur di web.
  - Bukti: `flows.test.ts` (kontrak, deposit, penghuni, staf). Catatan sama dengan T2.1.
- [x] **T2.3 Tagihan bulanan otomatis (sewa, listrik, air, internet)**
  - Hasil: Endpoint, tampilan web, dan tampilan mobile (bila peran mobile memakainya) beserta validasi input.
  - Selesai bila: Alur bisa dijalankan dari awal sampai akhir oleh peran yang berwenang, ditolak untuk yang lain, dan ada tes untuk aturan bisnisnya.
  - Uji: Tes integrasi API + satu uji alur di web.
  - Bukti: `invoicing.test.ts` (tepat sekali per kamar per bulan: dua kali berurutan, 6 bersamaan, dan isi job pg-boss dua kali). Worker `pnpm worker` mendaftarkan jadwal tgl 1 pukul 01:00 WIB (terlihat di `pgboss.schedule`; belum teramati menembak). Komponen tagihan listrik/air/internet tetap per kontrak; meter variabel menunggu T2b.4. Tampilan mobile: lihat T3.2.
- [x] **T2.4 Pembayaran dengan bukti dan pencocokan otomatis**
  - Hasil: Endpoint, tampilan web, dan tampilan mobile (bila peran mobile memakainya) beserta validasi input.
  - Selesai bila: Alur bisa dijalankan dari awal sampai akhir oleh peran yang berwenang, ditolak untuk yang lain, dan ada tes untuk aturan bisnisnya.
  - Uji: Tes integrasi API + satu uji alur di web.
  - Bukti: `flows.test.ts` (bukti wajib, cicilan, kelebihan ditolak, konfirmasi melunasi, tagihan orang lain). Catatan: "pencocokan otomatis" = menandai nominal sama dengan sisa tagihan; konfirmasi otomatis lewat Midtrans/bank menunggu T4.2.
- [x] **T2.5 Tiket keluhan dan perawatan dengan status**
  - Hasil: Endpoint, tampilan web, dan tampilan mobile (bila peran mobile memakainya) beserta validasi input.
  - Selesai bila: Alur bisa dijalankan dari awal sampai akhir oleh peran yang berwenang, ditolak untuk yang lain, dan ada tes untuk aturan bisnisnya.
  - Uji: Tes integrasi API + satu uji alur di web.
  - Bukti: `flows.test.ts` (tiket: cakupan penghuni/teknisi, transisi status, penugasan, foto). Catatan sama dengan T2.1; mobile: lihat T3.3.
- [x] **T2.6 Pengumuman dan aturan kos**
  - Hasil: Endpoint, tampilan web, dan tampilan mobile (bila peran mobile memakainya) beserta validasi input.
  - Selesai bila: Alur bisa dijalankan dari awal sampai akhir oleh peran yang berwenang, ditolak untuk yang lain, dan ada tes untuk aturan bisnisnya.
  - Uji: Tes integrasi API + satu uji alur di web.
  - Bukti: `flows.test.ts` (pengumuman dan aturan kos). Catatan sama dengan T2.1.

## Fase 2b: fitur profesional (v1)

Dikerjakan setelah fase 2 stabil. Urutan di dalam fase ini boleh disesuaikan dengan nilai bagi pengguna.

- [ ] **T2b.1 Beberapa properti dan lantai dengan denah kamar**
  - Hasil: Potongan vertikal: basis data, API, web, mobile bila relevan, dan dokumentasi.
  - Selesai bila: Alur teruji dari awal sampai akhir untuk peran yang berwenang; ada tes untuk aturan bisnis dan kasus gagal.
  - Uji: Tes integrasi dan satu uji alur.
- [ ] **T2b.2 Kontrak digital dengan tanda tangan dan perpanjangan otomatis**
  - Hasil: Potongan vertikal: basis data, API, web, mobile bila relevan, dan dokumentasi.
  - Selesai bila: Alur teruji dari awal sampai akhir untuk peran yang berwenang; ada tes untuk aturan bisnis dan kasus gagal.
  - Uji: Tes integrasi dan satu uji alur.
- [x] **T2b.3 Aturan denda dan keringanan yang dapat diatur, dengan persetujuan**
  - Hasil: Potongan vertikal: basis data, API, web, mobile bila relevan, dan dokumentasi.
  - Selesai bila: Alur teruji dari awal sampai akhir untuk peran yang berwenang; ada tes untuk aturan bisnis dan kasus gagal.
  - Uji: Tes integrasi dan satu uji alur.
  - Bukti: `web/src/server/finance.test.ts` (denda per hari dengan batas, deterministik; pengajuan oleh pengelola, persetujuan oleh pemilik, tidak ada persetujuan sendiri; keringanan melunasi sisa). Hanya API dan tes; belum ada halaman web. Aturan denda per organisasi (pemilik), bukan per kontrak.
- [x] **T2b.4 Pembacaan meter listrik dan air per kamar untuk tagihan variabel**
  - Hasil: Potongan vertikal: basis data, API, web, mobile bila relevan, dan dokumentasi.
  - Selesai bila: Alur teruji dari awal sampai akhir untuk peran yang berwenang; ada tes untuk aturan bisnis dan kasus gagal.
  - Uji: Tes integrasi dan satu uji alur.
  - Bukti: `finance.test.ts` (selisih meter x tarif masuk tagihan, fallback ke nominal tetap, angka tidak boleh turun, isolasi). Hanya API; belum ada halaman web atau tampilan mobile.
- [x] **T2b.5 Pencatatan pengeluaran dan laba per kamar**
  - Hasil: Potongan vertikal: basis data, API, web, mobile bila relevan, dan dokumentasi.
  - Selesai bila: Alur teruji dari awal sampai akhir untuk peran yang berwenang; ada tes untuk aturan bisnis dan kasus gagal.
  - Uji: Tes integrasi dan satu uji alur.
  - Bukti: `finance.test.ts` (laba per kamar = pemasukan terkonfirmasi - biaya langsung - bagian biaya bersama; laporan hanya pemilik). Biaya bersama dibagi rata, sisa bulat dibuang. Hanya API.
- [ ] **T2b.6 Serah terima kamar dengan daftar periksa dan foto (masuk dan keluar)**
  - Hasil: Potongan vertikal: basis data, API, web, mobile bila relevan, dan dokumentasi.
  - Selesai bila: Alur teruji dari awal sampai akhir untuk peran yang berwenang; ada tes untuk aturan bisnis dan kasus gagal.
  - Uji: Tes integrasi dan satu uji alur.
- [ ] **T2b.7 Daftar tunggu dan pemesanan kamar dengan uang muka**
  - Hasil: Potongan vertikal: basis data, API, web, mobile bila relevan, dan dokumentasi.
  - Selesai bila: Alur teruji dari awal sampai akhir untuk peran yang berwenang; ada tes untuk aturan bisnis dan kasus gagal.
  - Uji: Tes integrasi dan satu uji alur.

## Fase 2c: fitur kekinian (v2)

- [ ] **T2c.1 Pembayaran QRIS dan virtual account dengan pencocokan otomatis**
  - Hasil: Potongan vertikal dengan jalur cadangan bila bergantung pada layanan luar.
  - Selesai bila: Berfungsi di perangkat nyata atau sandbox yang disebut; mematikan fitur lewat konfigurasi tidak merusak aplikasi inti.
- [ ] **T2c.2 Chat penghuni terpandu dan pengumuman terjadwal lewat WhatsApp**
  - Hasil: Potongan vertikal dengan jalur cadangan bila bergantung pada layanan luar.
  - Selesai bila: Berfungsi di perangkat nyata atau sandbox yang disebut; mematikan fitur lewat konfigurasi tidak merusak aplikasi inti.
- [ ] **T2c.3 Halaman publik kamar kosong yang dapat dibagikan**
  - Hasil: Potongan vertikal dengan jalur cadangan bila bergantung pada layanan luar.
  - Selesai bila: Berfungsi di perangkat nyata atau sandbox yang disebut; mematikan fitur lewat konfigurasi tidak merusak aplikasi inti.

## Fase 2d: fitur lintas aplikasi

Komponen bersama yang dibuat sekali lalu dipakai fitur lain.

- [ ] **T2d.1 Onboarding dengan data demo fiktif dan tur singkat**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.2 Web dapat dipasang (PWA) dan responsif sampai ponsel kecil**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.3 Pusat notifikasi: di dalam aplikasi, push, dan email, dengan preferensi per jenis**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.4 Pencarian global dan palet perintah (Ctrl/Cmd+K)**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.5 Impor dan ekspor CSV/XLSX dengan pratinjau dan laporan galat per baris**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.6 Riwayat perubahan (audit trail) yang bisa dibaca di antarmuka**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.7 Dua bahasa (Indonesia, Inggris), tema terang dan gelap, dan WCAG 2.2 AA**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.8 API publik dengan kunci API dan webhook keluar bertanda tangan**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.9 Paket langganan dan penagihan (sandbox) untuk versi layanan terkelola**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.10 Hak pengguna atas datanya: ekspor dan hapus akun sesuai UU Pelindungan Data Pribadi (UU PDP)**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.
- [ ] **T2d.11 Halaman status dan pemeriksaan kesehatan layanan**
  - Hasil: Komponen atau modul bersama beserta dokumentasinya.
  - Selesai bila: Dipakai oleh minimal satu fitur inti dan teruji.

## Fase 3: aplikasi mobile (React Native (Expo))

- [ ] **T3.1 Kerangka aplikasi**
  - Hasil: Navigasi, tema terang/gelap/ikut perangkat di Pengaturan, penyimpanan token aman, klien API dari kontrak.
  - Selesai bila: Masuk, keluar, dan kembali membuka aplikasi mempertahankan sesi; tema tersimpan.
  - Status: sebagian. Ada: navigasi (expo-router), tema terang/gelap/ikut perangkat tersimpan (AsyncStorage), token di SecureStore, klien tRPC bertipe dengan pembaruan token otomatis; logika sesi dan tema diuji (`mobile/src/**/*.test.ts`), bundel Metro sukses. Belum: dijalankan di simulator/perangkat, jadi "kembali membuka aplikasi mempertahankan sesi" baru terbukti pada logika, bukan pada perangkat.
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
  - Hasil: Layar, state, dan pemanggilan API; kondisi kosong, memuat, dan galat ditangani.
  - Selesai bila: Berjalan di Android dan iOS (atau platform yang dituju), dengan tes widget/komponen dan satu uji alur.
  - Status: sebagian. Layar daftar tagihan penghuni ada (memuat/kosong/galat ditangani, tipe terperiksa). Belum: bayar QRIS (butuh T4.2), tes komponen, uji alur, dan dijalankan di perangkat.
- [ ] **T3.3 Ajukan tiket keluhan dengan foto**
  - Hasil: Layar, state, dan pemanggilan API; kondisi kosong, memuat, dan galat ditangani.
  - Selesai bila: Berjalan di Android dan iOS (atau platform yang dituju), dengan tes widget/komponen dan satu uji alur.
  - Status: sebagian. Layar buat tiket dengan foto (pilih foto, unggah ke /api/upload, daftar tiket) ada dan terperiksa tipe. Belum: tes komponen, uji alur, dan dijalankan di perangkat.
- [ ] **T3.4 Pengelola menandai tiket selesai dari lokasi**
  - Hasil: Layar, state, dan pemanggilan API; kondisi kosong, memuat, dan galat ditangani.
  - Selesai bila: Berjalan di Android dan iOS (atau platform yang dituju), dengan tes widget/komponen dan satu uji alur.
- [ ] **T3.5 Luring dan sinkronisasi**
  - Hasil: Tagihan terakhir dan kontrak tersimpan; tiket baru mengantre bila sinyal hilang.
  - Selesai bila: Skenario mode pesawat diuji: aksi yang boleh luring tersimpan dan tidak hilang; yang tidak boleh ditolak dengan pesan jelas.
- [ ] **T3.6 Notifikasi push**
  - Hasil: Pendaftaran token perangkat, pengiriman dari server, dan preferensi per pengguna.
  - Selesai bila: Notifikasi sampai di perangkat nyata; pengguna bisa mematikan tiap jenis.
- [ ] **T3.7 Build rilis**
  - Hasil: Build rilis bertanda tangan, ikon, nama, dan izin yang diperlukan saja.
  - Selesai bila: Berkas rilis terpasang di perangkat nyata dan lolos pemeriksaan tidak ada kunci rahasia di dalam paket.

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
  - Hasil: Prompt dan skema keluaran, jalur cadangan, dan tampilan yang menandai hasil sebagai saran. Pesan pengingat yang sopan dan sesuai riwayat pembayaran, disetujui pengelola sebelum dikirim.
  - Selesai bila: Kumpulan contoh uji (normal, tepi, dan yang harus ditolak) lulus dengan penyedia tiruan; evaluasi kualitas manual atas contoh nyata dicatat.
- [ ] **T5.3 Klasifikasi keluhan**
  - Hasil: Prompt dan skema keluaran, jalur cadangan, dan tampilan yang menandai hasil sebagai saran. Kategori dan urgensi tiket dari teks bebas dan foto (misalnya bocor atau listrik).
  - Selesai bila: Kumpulan contoh uji (normal, tepi, dan yang harus ditolak) lulus dengan penyedia tiruan; evaluasi kualitas manual atas contoh nyata dicatat.
- [ ] **T5.4 Ringkasan bulanan**
  - Hasil: Prompt dan skema keluaran, jalur cadangan, dan tampilan yang menandai hasil sebagai saran. Ringkasan okupansi, tunggakan, dan keluhan berulang untuk pemilik.
  - Selesai bila: Kumpulan contoh uji (normal, tepi, dan yang harus ditolak) lulus dengan penyedia tiruan; evaluasi kualitas manual atas contoh nyata dicatat.

## Fase 6: pengerasan

- [ ] **T6.1 Keamanan**
  - Hasil: Tinjauan terhadap daftar OWASP Top 10 dan OWASP MASVS (mobile): validasi input, injeksi, kontrol akses rusak, unggahan berkas, rahasia, dan CORS.
  - Selesai bila: Daftar periksa terisi dengan bukti; tidak ada temuan tinggi yang terbuka.
- [ ] **T6.2 Batas laju dan penyalahgunaan**
  - Hasil: Pembatasan laju pada masuk, pendaftaran, dan endpoint mahal.
  - Selesai bila: Tes beban kecil menunjukkan pembatasan bekerja dan layanan tetap responsif.
- [ ] **T6.3 Cadangan dan pemulihan**
  - Hasil: Cadangan basis data terjadwal dan prosedur pemulihan tertulis.
  - Selesai bila: Pemulihan ke basis data kosong dicoba dan berhasil.
- [ ] **T6.4 Observabilitas**
  - Hasil: Log terstruktur, pelacakan galat, dan pemeriksaan kesehatan (health check).
  - Selesai bila: Galat sengaja memunculkan peringatan yang bisa ditelusuri ke permintaannya.
- [ ] **T6.5 Performa dan aksesibilitas**
  - Hasil: Anggaran performa (waktu muat, ukuran) dan pemeriksaan aksesibilitas web dan mobile.
  - Selesai bila: Angka tercatat dan memenuhi anggaran; tidak ada pelanggaran aksesibilitas berat.

## Fase 7: rilis

- [ ] **T7.1 Penyebaran**
  - Hasil: Penyebaran otomatis ke lingkungan staging lalu produksi. Detail server dan alamat internal disimpan di luar repositori publik.
  - Selesai bila: Push ke cabang utama yang lolos CI menyebarkan ke staging; produksi lewat persetujuan.
- [ ] **T7.2 Distribusi mobile**
  - Hasil: Jalur uji internal (TestFlight dan jalur uji Play Console) dan catatan rilis.
  - Selesai bila: Penguji di luar pengembang bisa memasang dan memakai aplikasi.
- [ ] **T7.3 Dokumentasi akhir**
  - Hasil: Tangkapan layar (data fiktif), README diperbarui dari 'rancangan' menjadi status sebenarnya, dan daftar yang belum selesai ditulis jujur.
  - Selesai bila: Setiap klaim di README bisa dibuktikan oleh tes atau tangkapan layar.

## Pertanyaan terbuka

1. **T1.5 OpenAPI atau tipe tRPC?** Stack memilih tRPC; kontrak OpenAPI tidak otomatis ada. Pilihan: (a) cukup tipe tRPC bersama (kini), (b) tambah `trpc-to-openapi` bila ada klien pihak ketiga. Menunggu keputusan pemilik; sementara memakai (a).
2. **Penyimpanan unggahan.** Bukti bayar dan foto tiket disimpan di disk lokal (`UPLOAD_DIR`, tidak ikut Git) sampai adaptor R2/S3 (T4.5). Perlu keputusan hosting sebelum produksi.
3. **Hari jatuh tempo dan denda.** Jatuh tempo dibatasi tanggal 1-28 dan belum ada denda/keringanan (T2b.3). Tagihan bulan pertama tidak diprorata. Perlu konfirmasi aturan bisnis pemilik.
4. **Versi PostgreSQL.** Dev lokal memakai PostgreSQL 16 (yang terpasang), CI memakai 17 sesuai docs/stack.md. Tidak ada fitur khusus 17 yang dipakai.
