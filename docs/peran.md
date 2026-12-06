# Peran dan hak akses

Kontrol akses berbasis peran (RBAC). Aturan diperiksa di server pada setiap permintaan; antarmuka hanya menyembunyikan menu.

## Peran

| Peran | Wewenang |
|---|---|
| Pemilik | semua kos dan laporan |
| Pengelola | kamar, tagihan, dan tiket |
| Teknisi | tiket perbaikan yang ditugaskan |
| Penghuni | tagihan, tiket, dan kontrak sendiri |
| Calon penghuni | melihat kamar kosong dan memesan |

## Aturan umum

- Peran paling rendah adalah default; peran lebih tinggi diberikan oleh peran di atasnya, tidak bisa dipilih sendiri saat mendaftar.
- Data dibatasi per organisasi atau lingkungan (multi-tenant): satu organisasi tidak bisa membaca data organisasi lain.
- Aksi sensitif (hapus, ubah angka keuangan, cabut akses) mewajibkan peran tertentu dan dicatat di log audit (siapa, kapan, apa, nilai sebelum dan sesudah).
- Log audit tidak bisa diubah atau dihapus oleh peran mana pun di aplikasi.
- Sesi memakai token berumur pendek; pencabutan peran berlaku pada permintaan berikutnya.

## Matriks izin

Diisi pada tonggak 1 bersama skema. Bentuknya: baris = aksi, kolom = peran (Pemilik, Pengelola, Teknisi, Penghuni, Calon penghuni), sel = diizinkan, hanya milik sendiri, atau ditolak. Setiap sel menjadi satu tes otomatis.
