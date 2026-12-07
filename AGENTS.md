# AGENTS.md: panduan untuk agen dan kontributor

Proyek: **KostTertib** (React Native (Expo) + web). Status: tahap rancangan.

## Urutan baca

1. `README.md` lalu `docs/masalah.md` dan `docs/fitur.md` (apa dan mengapa).
2. `docs/stack.md`, `docs/arsitektur.md`, `docs/peran.md`, `docs/integrasi.md`, `docs/ai.md`, `docs/mobile.md`.
3. `docs/implementasi.md` (apa yang dikerjakan, berurutan).

## Cara kerja

- Ambil tugas pertama yang belum dicentang di `docs/implementasi.md` yang prasyaratnya selesai. Jangan melompati fase tanpa alasan tertulis.
- Satu tugas, satu cabang, satu commit bermakna. Tes dulu bila mengubah aturan bisnis.
- Centang tugas hanya setelah kriteria "Selesai bila" terbukti. Sertakan perintah dan hasilnya.
- Bila rencana keliru, ubah rencananya lebih dulu dalam commit terpisah.

## Aturan keras

- Jangan menaruh rahasia, kunci, atau data nyata di repositori. Konfigurasi masuk `.env.example` tanpa nilai.
- Kontrol akses diperiksa di server. Menyembunyikan menu di klien bukan kontrol akses.
- Layanan pihak ketiga hanya lewat adaptor dan harus bisa dimatikan lewat konfigurasi.
- AI adalah penunjang. Jangan membuat AI mengambil keputusan yang dilarang di `docs/ai.md`. Keluaran model harus divalidasi skema dan selalu punya jalur tanpa AI.
- Jangan mengirim data pribadi ke layanan AI tier gratis.
- Jangan menyatakan fitur selesai bila hanya dijalankan sekali secara manual; harus ada tes yang bisa diulang.
- Laporkan apa yang tidak diuji. Jangan menulis "berfungsi" di README untuk bagian yang belum teruji.

## Gaya

- Identifier kode berbahasa Inggris; dokumen dan teks antarmuka berbahasa Indonesia.
- Pesan commit singkat dan menjelaskan alasan perubahan.
- Satu perubahan perilaku per commit, dan jangan mencampur pemformatan besar dengan perubahan logika.

## Saat ragu

Berhenti dan tulis pertanyaan di bagian atas `docs/implementasi.md` (bagian "Pertanyaan terbuka") daripada menebak keputusan produk atau keamanan.

## Aturan commit dan push

- Jangan pernah menambahkan trailer `Co-Authored-By` untuk AI (Claude atau lainnya) maupun baris "Generated with ..." di pesan commit, PR, atau berkas.
- Commit dan push langsung ke `main`; tidak memakai pull request. Jalankan `git pull --rebase` sebelum push.
- Commit kecil dan bermakna, pesan berbahasa Indonesia bergaya konvensional (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Push hanya bila tes lokal lulus, lalu pastikan CI di `main` hijau; bila merah, perbaiki sebelum lanjut.
- Satu repo dikerjakan satu agen pada satu waktu; komit hanya berkas yang Anda ubah.
