# Bahan tinjauan hukum

**Bukan nasihat hukum.** Disusun agen pengembang untuk dibawa ke ahli hukum. Sistem dan templat
kontrak **belum dinyatakan sesuai ketentuan hukum** sampai divalidasi profesional.

Objek: templat perjanjian versi `2026-12.1` (`web/src/server/services/contract-document.ts`) dan
perlakuan data pribadi.

## Klausul perjanjian yang perlu ditinjau

| # | Hal | Masalah yang mungkin | Rekomendasi untuk dinilai |
|---|---|---|---|
| H1 | Identitas para pihak (Pasal 1) | Hanya nama; tanpa NIK, alamat, atau wakil usaha | Tambahkan identitas dan kapasitas penanda tangan |
| H2 | Potongan deposit diberlakukan sepihak (Pasal 5) | Berisiko dianggap klausula baku yang merugikan konsumen (UU 8/1999 Pasal 18) | Tambahkan tenggang keberatan, bukti wajib, dan jalur penyelesaian sebelum dipotong |
| H3 | Pengembalian deposit | Tidak ada batas waktu | Tetapkan, mis. paling lambat 14 hari setelah serah terima keluar |
| H4 | Uang muka hangus (Pasal 5) | Bisa dinilai tidak seimbang, terutama bila batal sangat dini | Nyatakan jelas sebelum membayar; pertimbangkan pengembalian sebagian |
| H5 | Denda keterlambatan (Pasal 4) | Besaran bebas diatur pengelola | Tetapkan batas wajar |
| H6 | Pengakhiran karena tunggakan (Pasal 8) | "Pelanggaran berat" tidak didefinisikan; tidak mengatur barang tertinggal atau larangan mengunci kamar | Definisikan; atur prosedur pengosongan yang sah |
| H7 | Penghentian oleh penyewa | Tidak diatur penghentian sebelum masa berakhir | Atur pemberitahuan, sisa sewa, dan deposit |
| H8 | Perpanjangan otomatis (Pasal 8) | Perlu persetujuan yang jelas; harga tetap | Tampilkan terpisah saat tanda tangan; atur perubahan harga |
| H9 | Tanggung jawab pengelola (Pasal 6) | Tidak ada ketentuan kehilangan, kerusakan barang, kebakaran, keadaan kahar | Tambahkan pembatasan tanggung jawab yang proporsional |
| H10 | Data pribadi (Pasal 9) | Terlalu umum untuk UU 27/2022 | Sebut jenis data, tujuan, dasar pemrosesan, penerima, masa simpan, dan hak subjek data |
| H11 | Persetujuan elektronik (Pasal 11) | Tanda tangan tidak tersertifikasi; kekuatan pembuktian terbatas | Nilai apakah perlu penyedia tersertifikasi atau meterai elektronik |
| H12 | Perselisihan (Pasal 10) | Tanpa tahapan dan tenggat | Tambahkan tenggat musyawarah dan opsi mediasi |
| H13 | Aturan kos | Dirujuk sebagai "yang diumumkan lewat aplikasi" sehingga bisa berubah sepihak | Lampirkan versi saat tanda tangan; atur cara perubahan |

## Dokumen layanan yang belum ada

- Kebijakan privasi dan syarat layanan untuk pengguna KostTertib (pemilik, penghuni, calon).
- Pembagian peran UU PDP: pemilik kos sebagai Pengendali, penyedia KostTertib sebagai Prosesor, beserta perjanjian pemrosesan data.
- Prosedur pemberitahuan kebocoran data (UU PDP: paling lambat 3×24 jam).
- Persetujuan wali bila pengguna di bawah umur.

## Perlakuan data di sistem saat ini

| Data | Saat akun dihapus |
|---|---|
| Nama, email, telepon, sesi, tautan masuk sosial, foto keluhan | Dihapus atau dianonimkan |
| Tagihan, pembayaran, bukti bayar, perjanjian bertanda tangan, log audit | Dipertahankan |
| Foto serah terima, foto kamar | Dipertahankan |
| Cadangan basis data | Terhapus sendiri setelah 14 hari di server; salinan luar mengikuti aturan tempat simpan |

**Perlu keputusan ahli hukum:** dasar dan lama retensi tiap arsip, serta apakah nama di dalam
perjanjian dan log audit boleh tetap disimpan.
