#!/usr/bin/env bash
# Cadangan basis data dan unggahan. Pakai: deploy/backup.sh
set -euo pipefail
umask 077
APP_ROOT="${APP_ROOT:-/srv/kosttertib}"
set -a; . "${ENV_FILE:-$APP_ROOT/shared/.env}"; set +a
out="$APP_ROOT/backups"
stamp="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$out"

pg_dump --format=custom --no-owner --file="$out/db-$stamp.dump.part" "$DATABASE_URL"
mv "$out/db-$stamp.dump.part" "$out/db-$stamp.dump"
echo "$out/db-$stamp.dump"

if [ -d "${UPLOAD_DIR:-}" ]; then
  tar -czf "$out/uploads-$stamp.tar.gz" -C "$UPLOAD_DIR" .
  echo "$out/uploads-$stamp.tar.gz"
fi

# Simpan 14 hari terakhir; hanya berkas buatan skrip ini.
find "$out" -maxdepth 1 -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +14 -delete
