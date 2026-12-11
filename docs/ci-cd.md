# CI/CD

## CI
Workflow `.github/workflows/ci.yml`, job `check` (PostgreSQL 17 sebagai layanan): `pnpm check` (lint, format, tipe), `pnpm test`, dan `pnpm build` untuk web. Jalan pada setiap push dan pull request. Workflow `pantau.yml` terpisah dan tidak berubah.

## Cabang `release`
Job `release` di workflow CI menjalankan `git push origin HEAD:refs/heads/release`. Job ini hanya jalan pada push ke `main` dan hanya setelah semua job CI hijau, jadi `release` selalu menunjuk commit yang lulus CI. Tidak ada tag, tidak ada kunci SSH, dan GitHub tidak punya akses ke server.

## Sisi server (BELUM dipasang)
Model yang dituju adalah model tarik: server yang menarik cabang `release`, bukan GitHub yang mendorong. **Penarik di VPS untuk project ini belum dipasang oleh pekerjaan ini dan harus disiapkan terpisah.** Sampai itu selesai, tidak ada deploy otomatis; cabang `release` hanya penanda commit yang aman dirilis.

Catatan kosttertib: server tidak memegang kunci GitHub. Kode dikirim ke server lewat `git bundle` (lihat `deploy/README.md`). Jadi penarik di server tidak bisa memakai `git pull` dari GitHub begitu saja; mekanisme penerimaan cabang `release` perlu dirancang terpisah.
