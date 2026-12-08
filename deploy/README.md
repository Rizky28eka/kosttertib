# Deployment KostTertib

Satu server Linux dengan Node 22+, pnpm, PostgreSQL (disarankan 17), nginx, dan certbot.
Aplikasi berjalan dengan `NODE_ENV=production`; integrasi memakai sandbox.
Status (2026-12-08): terpasang di server dan melayani `https://kosttertib.hellobolo.id`.

## Pemasangan pertama

1. DNS: record `A` untuk `kosttertib.hellobolo.id` ke alamat server.
2. Pengguna sistem dan folder:

   ```bash
   sudo useradd --system --create-home --home-dir /home/kosttertib --shell /bin/bash kosttertib
   sudo install -d -o kosttertib -g kosttertib /srv/kosttertib /srv/kosttertib/shared /srv/kosttertib/shared/uploads
   ```

3. Basis data baru, terpisah dari aplikasi lain:

   ```bash
   sudo -u postgres createuser --pwprompt kosttertib
   sudo -u postgres createdb --owner kosttertib kosttertib
   ```

4. Salin `env.production.example` ke `/srv/kosttertib/shared/.env`, isi `DATABASE_URL`
   (`postgres://kosttertib:...@127.0.0.1:5432/kosttertib`) dan `AUTH_SECRET`
   (`openssl rand -hex 32`), lalu `chmod 600`.
5. Salin `*.service` dan `*.timer` ke `/etc/systemd/system/`, lalu
   `sudo systemctl daemon-reload && sudo systemctl enable kosttertib-web kosttertib-worker kosttertib-backup.timer`.
6. Beri hak sudo sebatas me-restart dua layanan:
   `sudo install -m 440 deploy/sudoers-kosttertib /etc/sudoers.d/kosttertib`.
7. Rilis pertama (server perlu akses baca ke repositori, mis. deploy key):

   ```bash
   REPO_URL=git@github.com:Rizky28eka/kosttertib.git ./deploy/deploy.sh main
   sudo systemctl start kosttertib-backup.timer
   ```

8. nginx dan SSL: salin `nginx.conf`, aktifkan, `sudo nginx -t && sudo systemctl reload nginx`,
   lalu `sudo certbot --nginx -d kosttertib.hellobolo.id`.
9. Verifikasi: `https://kosttertib.hellobolo.id/api/health` bernilai `operational`.

Jangan menjalankan `db:seed` atau `db:down` di server (keduanya juga menolak di produksi).

## Tanpa akses repositori dari server

Server saat ini tidak memegang kunci GitHub; kode dikirim sebagai paket Git. Dari mesin pengembang,
setelah CI `main` hijau (`SERVER` = alias SSH):

```bash
git bundle create kosttertib.bundle main HEAD
ssh "$SERVER" 'cat > /srv/kosttertib/source.bundle && chown kosttertib: /srv/kosttertib/source.bundle' < kosttertib.bundle
ssh "$SERVER" "sudo -u kosttertib -H bash -c 'cd /srv/kosttertib && PATH=\$HOME/.local/node_modules/.bin:\$PATH nice ./current/deploy/deploy.sh main'"
```

`pnpm` dipasang hanya untuk pengguna `kosttertib` di `~/.local`. Perubahan pada `*.service` atau
`nginx.conf` tidak ikut terpasang oleh skrip rilis dan harus disalin manual.

## Rilis berikutnya, rollback, pemulihan

```bash
./deploy/deploy.sh main            # cadangan otomatis, kembali ke rilis lama bila tidak sehat
./deploy/rollback.sh               # rilis sebelumnya
./deploy/restore.sh <berkas.dump> <url-basis-data-kosong>
```

Rollback tidak menurunkan skema, jadi migrasi harus tetap kompatibel dengan rilis sebelumnya.
Folder rilis lama dan cadangan di server yang sama perlu dikelola: hapus rilis lama secara berkala,
dan salin `/srv/kosttertib/backups` ke luar server.

## Cadangan di luar server

1. `gpg` dan `rclone` sudah terpasang di server saat ini; buat tujuan di server lain atau layanan objek (R2, S3, SFTP):
   `sudo -u kosttertib -H rclone config`.
2. Buat sandi enkripsi dan **simpan salinannya di luar server** (tanpa sandi cadangan tidak bisa dibuka):
   `openssl rand -base64 32 > /srv/kosttertib/shared/backup.sandi`, lalu `chmod 600`.
3. Isi `.env`: `BACKUP_REMOTE=nama:folder` dan `BACKUP_PASSPHRASE_FILE=/srv/kosttertib/shared/backup.sandi`.
4. Uji: `sudo systemctl start kosttertib-backup.service`.

## Uji pemulihan

Tidak menyentuh basis data aplikasi; memakai basis data sementara yang dibuang lagi.

```bash
sudo CREATE_DB='runuser -u postgres -- createdb -O kosttertib' DROP_DB='runuser -u postgres -- dropdb' \
  /srv/kosttertib/current/deploy/restore-check.sh <db.dump[.gpg]> <uploads.tar.gz[.gpg]> [berkas-sandi]
```

## Pemantauan dan peringatan

Dua lapis: di server tiap 5 menit (`monitor.sh`: situs, health, layanan, disk, umur cadangan,
sertifikat, galat aplikasi) dan dari luar tiap jam (GitHub Actions `pantau.yml`, email ke pemilik
repositori; memakai kuota menit Actions).

```bash
sudo cp current/deploy/kosttertib-monitor.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now kosttertib-monitor.timer
```

Kanal peringatan di `.env`: `ALERT_TELEGRAM_TOKEN` dan `ALERT_TELEGRAM_CHAT`, atau
`ALERT_WEBHOOK_URL`. Tanpa itu peringatan hanya masuk journal.

## Belum tersedia

- Berkas unggahan di disk server, belum di R2/S3 (T4.5).
- Verifikasi email saat mendaftar; pendaftaran organisasi terbuka untuk umum.
- Pemantau luar hanya tiap jam; untuk deteksi cepat pakai layanan pemantau khusus.
