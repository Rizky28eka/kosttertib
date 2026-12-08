# Keamanan

## Yang diterapkan

- Hak akses diperiksa di server pada setiap permintaan dan tiap sel matriks peran diuji; data antar
  organisasi terpisah.
- Kata sandi di-hash dengan scrypt; token sesi dan atur ulang disimpan sebagai HMAC, sekali pakai.
- Query berparameter, validasi masukan, pemeriksaan jenis berkas dari isinya, header keamanan.
- Pemeriksaan asal permintaan, batas laju pada autentikasi dan halaman publik.
- Pesan galat internal tidak dikirim ke klien.
- Tes terkait: `web/src/server/security.test.ts`, `rbac.test.ts`, `auth.test.ts`, `privacy.test.ts`.

## Cakupan tinjauan

Tinjauan internal oleh pengembang, **bukan** uji penetrasi independen. Daftar temuan dan risiko yang
belum ditutup disimpan di luar repositori ini.

## Melaporkan kerentanan

Jangan membuka isu publik. Hubungi pemilik repositori secara pribadi.
