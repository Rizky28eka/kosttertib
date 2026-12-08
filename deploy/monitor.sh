#!/usr/bin/env bash
# Memeriksa situs, layanan, disk, cadangan, sertifikat, dan galat aplikasi. Memberi tahu sekali saat
# masalah muncul atau berubah, dan sekali saat pulih. Dijalankan timer tiap 5 menit.
set -uo pipefail
APP_ROOT="${APP_ROOT:-/srv/kosttertib}"
ENV_FILE="${ENV_FILE:-$APP_ROOT/shared/.env}"
[ ! -f "$ENV_FILE" ] || { set -a; . "$ENV_FILE"; set +a; }
HEALTH="${MONITOR_URL:-${APP_URL:-https://kosttertib.hellobolo.id}/api/health}"
SERVICES="${MONITOR_SERVICES:-kosttertib-web kosttertib-worker}"
STATE="${MONITOR_STATE:-$APP_ROOT/backups/.pantau}"
problems=()

body="$(curl -sS -m 20 "$HEALTH" 2>/dev/null)" || body=""
case "$body" in
  *'"status":"operational"'*) ;;
  "") problems+=("situs tidak bisa diakses") ;;
  *) problems+=("health check tidak normal: $body") ;;
esac

for s in $SERVICES; do
  systemctl is-active --quiet "$s" || problems+=("layanan $s berhenti")
done

used="$(df -P "$APP_ROOT" | awk 'NR==2 {print $5+0}')"
[ "${used:-0}" -lt "${DISK_LIMIT:-90}" ] || problems+=("disk terpakai ${used}%")

last="$(cat "$APP_ROOT/backups/.berhasil" 2>/dev/null || echo 0)"
[ $(($(date -u +%s) - last)) -lt $((26 * 3600)) ] || problems+=("cadangan tidak berhasil lebih dari 26 jam")

case "$HEALTH" in
  https://*)
    host="${HEALTH#https://}"; host="${host%%/*}"
    echo | openssl s_client -connect "$host:443" -servername "$host" 2>/dev/null |
      openssl x509 -noout -checkend $((14 * 86400)) >/dev/null 2>&1 ||
      problems+=("sertifikat TLS habis dalam 14 hari atau tidak terbaca") ;;
esac

if command -v journalctl >/dev/null; then
  errors="$(journalctl -u kosttertib-web -u kosttertib-worker --since '-5 min' -o cat 2>/dev/null |
    grep -cE '\[trpc\]|\[health\]|\[mailer\] gagal|Error:|⨯' || true)"
  [ "${errors:-0}" -eq 0 ] || problems+=("$errors baris galat aplikasi dalam 5 menit terakhir")
fi

notify() {
  echo "$1"
  local sent=""
  if [ -n "${ALERT_TELEGRAM_TOKEN:-}" ] && [ -n "${ALERT_TELEGRAM_CHAT:-}" ]; then
    # Token lewat berkas konfigurasi curl agar tidak terlihat di daftar proses.
    printf 'url = "https://api.telegram.org/bot%s/sendMessage"\n' "$ALERT_TELEGRAM_TOKEN" |
      curl -fsS -m 20 -K - --data-urlencode "chat_id=$ALERT_TELEGRAM_CHAT" --data-urlencode "text=$1" >/dev/null && sent=1
  fi
  if [ -n "${ALERT_WEBHOOK_URL:-}" ]; then
    curl -fsS -m 20 --data-urlencode "text=$1" "$ALERT_WEBHOOK_URL" >/dev/null && sent=1
  fi
  [ -n "$sent" ] && return 0
  if [ -z "${ALERT_TELEGRAM_TOKEN:-}${ALERT_WEBHOOK_URL:-}" ]; then
    echo "peringatan hanya tercatat di log: kanal belum dikonfigurasi" >&2
    return 0
  fi
  echo "gagal mengirim peringatan; dicoba lagi pada jalan berikutnya" >&2
  return 1
}

# Angka berubah-ubah tidak dianggap masalah baru.
key="$(printf '%s\n' "${problems[@]:-}" | sed -E 's/[0-9]+//g; s/\{.*//' )"
old="$(cat "$STATE" 2>/dev/null || true)"
if [ "${#problems[@]}" -gt 0 ]; then
  if [ "$key" = "$old" ] || notify "KostTertib BERMASALAH:$(printf '\n- %s' "${problems[@]}")"; then
    printf '%s' "$key" > "$STATE"
  fi
  exit 1
fi
if [ -z "$old" ] || notify "KostTertib pulih: semua pemeriksaan normal."; then
  : > "$STATE"
fi
