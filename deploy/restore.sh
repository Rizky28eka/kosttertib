#!/usr/bin/env bash
# Memulihkan cadangan ke basis data KOSONG. Menolak bila tujuan sudah berisi tabel.
# Pakai: deploy/restore.sh <berkas.dump> <url-basis-data-kosong>
set -euo pipefail
[ $# -eq 2 ] || { echo "pakai: $0 <berkas.dump> <url-basis-data-kosong>" >&2; exit 2; }
. "$(cd "$(dirname "$0")" && pwd)/pg-url.sh"
pg_split "$2"
tables="$(psql "$PG_URL" -Atc "select count(*) from information_schema.tables where table_schema not in ('pg_catalog','information_schema')")"
[ "$tables" = "0" ] || { echo "Ditolak: basis data tujuan sudah berisi $tables tabel." >&2; exit 1; }
# pg_restore versi 17 menulis `SET transaction_timeout` yang ditolak server 16 ke bawah,
# jadi SQL-nya disaring lalu dijalankan psql dalam satu transaksi (gagal = tidak ada yang berubah).
pg_restore --no-owner --file=- "$1" |
  sed '/^SET transaction_timeout = 0;$/d' |
  psql "$PG_URL" --quiet --single-transaction -v ON_ERROR_STOP=1 >/dev/null
echo "Pulih. Organisasi: $(psql "$PG_URL" -Atc 'select count(*) from organizations'), pengguna: $(psql "$PG_URL" -Atc 'select count(*) from users')"
