# Dipakai deploy.sh dan rollback.sh.
APP_ROOT="${APP_ROOT:-/srv/kosttertib}"
RESTART_CMD="${RESTART_CMD:-sudo systemctl restart kosttertib-web kosttertib-worker}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:3100/api/health}"

# Sehat = basis data dan worker normal. Integrasi opsional yang terganggu tidak menggagalkan rilis.
healthy() {
  local body
  for _ in $(seq 1 45); do
    body="$(curl -fsS -m 5 "$HEALTH_URL" 2>/dev/null || true)"
    case "$body" in
      *'"name":"database","state":"operational"'*'"name":"worker","state":"operational"'*) return 0 ;;
    esac
    sleep 2
  done
  echo "Health check gagal: ${body:-tidak ada jawaban}" >&2
  return 1
}

# Arahkan `current` ke sebuah rilis, mulai ulang, lalu periksa.
activate() {
  ln -sfn "$1" "$APP_ROOT/current"
  eval "$RESTART_CMD"
  healthy
}
