# Memisahkan kata sandi dari URL PostgreSQL agar tidak muncul di daftar proses server.
# pg_split <url>  -> mengisi PG_URL (tanpa sandi) dan mengekspor PGPASSWORD bila ada.
pg_split() {
  local rest auth pw
  PG_URL="$1"
  case "$1" in *://*:*@*) ;; *) return 0 ;; esac
  rest="${1#*://}"
  auth="${rest%@*}"
  case "$auth" in *:*) ;; *) return 0 ;; esac
  pw="${auth#*:}"
  PG_URL="${1%%://*}://${auth%%:*}@${rest##*@}"
  # Kata sandi di URL bisa disandikan persen.
  PGPASSWORD="$(printf '%b' "${pw//%/\\x}")"
  export PGPASSWORD
}
