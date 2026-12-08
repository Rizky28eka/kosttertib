#!/usr/bin/env bash
# Cadangan basis data dan unggahan. Pakai: deploy/backup.sh
set -euo pipefail
umask 077
APP_ROOT="${APP_ROOT:-/srv/kosttertib}"
set -a; . "${ENV_FILE:-$APP_ROOT/shared/.env}"; set +a
. "$(cd "$(dirname "$0")" && pwd)/pg-url.sh"
pg_split "$DATABASE_URL"
out="$APP_ROOT/backups"
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out"

pg_dump --format=custom --no-owner --file="$out/db-$stamp.dump.part" "$PG_URL"
mv "$out/db-$stamp.dump.part" "$out/db-$stamp.dump"
echo "$out/db-$stamp.dump"

if [ -d "${UPLOAD_DIR:-}" ]; then
  tar -czf "$out/uploads-$stamp.tar.gz" -C "$UPLOAD_DIR" .
  echo "$out/uploads-$stamp.tar.gz"
fi

# Salinan di luar server: terenkripsi dulu, lalu dikirim dengan rclone (R2, S3, SFTP, dll.).
# Gagal mengirim = skrip gagal, agar pemantau memberi tahu.
if [ -n "${BACKUP_REMOTE:-}" ]; then
  : "${BACKUP_PASSPHRASE_FILE:?BACKUP_PASSPHRASE_FILE wajib bila BACKUP_REMOTE diisi}"
  for f in "$out/db-$stamp.dump" "$out/uploads-$stamp.tar.gz"; do
    [ -f "$f" ] || continue
    gpg --batch --quiet --yes --symmetric --cipher-algo AES256 --pinentry-mode loopback \
      --passphrase-file "$BACKUP_PASSPHRASE_FILE" --output "$f.gpg" "$f"
    rclone copyto "$f.gpg" "$BACKUP_REMOTE/$(basename "$f.gpg")"
    rclone lsf "$BACKUP_REMOTE/$(basename "$f.gpg")" | grep -q . || { echo "salinan luar tidak ditemukan" >&2; exit 1; }
    rm -f "$f.gpg"
    echo "terkirim: $BACKUP_REMOTE/$(basename "$f.gpg")"
  done
fi
date -u +%s > "$out/.berhasil"

# Simpan 14 hari terakhir; hanya berkas buatan skrip ini.
find "$out" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +14 -delete
