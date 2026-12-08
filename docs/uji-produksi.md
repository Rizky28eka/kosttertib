# Daftar periksa autentikasi di produksi

Dijalankan **pemilik sendiri** (agen tidak memasukkan kata sandi di situs produksi). Pakai alamat
email uji milik Anda dan nama organisasi "UJI - hapus nanti"; jangan memakai akun pengguna asli.

| # | Langkah | Harapan |
|---|---|---|
| 1 | Daftar di `/register` | Masuk ke Ringkasan |
| 2 | Keluar, lalu buka `/rooms` | Dialihkan ke halaman masuk |
| 3 | Masuk dengan sandi salah | "Email atau kata sandi salah" |
| 4 | Masuk dengan sandi benar | Berhasil |
| 5 | Biarkan 20 menit, lalu klik menu lain | Tetap masuk, alamat tetap `kosttertib.hellobolo.id` |
| 6 | `/forgot` (setelah SMTP diisi) | Email datang dalam beberapa menit |
| 7 | Buka tautan, ganti sandi, masuk | Berhasil; sesi di perangkat lain keluar |
| 8 | Pakai tautan yang sama lagi | Ditolak |
| 9 | "Data saya" lalu unduh data | Berkas JSON terunduh |
| 10 | "Data saya" lalu hapus akun uji | Keluar; tidak bisa masuk lagi |

Rilis yang diuji: `c137a74`. Langkah 6-8 menunggu SMTP.

Catat tanggal dan hasil tiap langkah di sini.

| Tanggal | Penguji | Hasil |
|---|---|---|
| | | |
