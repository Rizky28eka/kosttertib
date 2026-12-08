#!/usr/bin/env bash
# Membuktikan sebuah cadangan bisa dipulihkan, tanpa menyentuh basis data yang dipakai aplikasi:
# memulihkan ke basis data sementara, mencocokkan isinya dengan arsip unggahan, lalu membuangnya.
# Pakai: deploy/restore-check.sh <db.dump> [uploads.tar.gz] [kata-sandi-gpg]
# CREATE_DB dan DROP_DB dapat diganti, mis. "runuser -u postgres -- createdb -O kosttertib".
set -euo pipefail
[ $# -ge 1 ] || { echo "pakai: $0 <db.dump[.gpg]> [uploads.tar.gz[.gpg]] [berkas-sandi]" >&2; exit 2; }
here="$(cd "$(dirname "$0")" && pwd)"
APP_ROOT="${APP_ROOT:-/srv/kosttertib}"
set -a; . "${ENV_FILE:-$APP_ROOT/shared/.env}"; set +a
CREATE_DB="${CREATE_DB:-createdb}"
DROP_DB="${DROP_DB:-dropdb}"
work="$(mktemp -d)"
name="kt_ujipulih_$(date +%s)_$$"
target="$(printf '%s' "$DATABASE_URL" | sed -E "s#/[^/?]+(\?.*)?\$#/$name\1#")"
[ "$target" != "$DATABASE_URL" ] || { echo "gagal menyusun URL sementara" >&2; exit 1; }
created=""
cleanup() {
  # Hanya basis data buatan skrip ini.
  [ -z "$created" ] || $DROP_DB "$name"
  rm -rf "$work"
}
trap cleanup EXIT

plain() { # berkas -> jalur berkas terbuka
  case "$1" in
    *.gpg)
      gpg --batch --quiet --pinentry-mode loopback --passphrase-file "$pass" \
        --output "$work/$(basename "${1%.gpg}")" --decrypt "$1"
      echo "$work/$(basename "${1%.gpg}")" ;;
    *) echo "$1" ;;
  esac
}
pass="${3:-${BACKUP_PASSPHRASE_FILE:-}}"
dump="$(plain "$1")"

. "$here/pg-url.sh"
pg_split "$DATABASE_URL"
live="$PG_URL"
pg_split "$target"
scratch="$PG_URL"

$CREATE_DB "$name"; created=1
"$here/restore.sh" "$dump" "$target"
for t in organizations users rooms contracts invoices payments files audit_logs; do
  echo "$t: pulih=$(psql "$scratch" -Atc "select count(*) from $t") aktif=$(psql "$live" -Atc "select count(*) from $t")"
done

if [ -n "${2:-}" ]; then
  mkdir -p "$work/uploads"
  tar -xzf "$(plain "$2")" -C "$work/uploads"
  missing=0 total=0
  while IFS= read -r path; do
    [ -n "$path" ] || continue
    total=$((total + 1))
    [ -f "$work/uploads/${path#"$UPLOAD_DIR"/}" ] || missing=$((missing + 1))
  done < <(psql "$scratch" -Atc "select path from files")
  echo "berkas dirujuk basis data: $total, tidak ada di arsip: $missing"
  [ "$missing" -eq 0 ] || { echo "UJI GAGAL: arsip unggahan tidak lengkap" >&2; exit 1; }
fi
echo "UJI PEMULIHAN LULUS"
