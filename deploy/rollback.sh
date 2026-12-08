#!/usr/bin/env bash
# Kembali ke rilis sebelumnya, atau ke rilis tertentu. Skema basis data TIDAK diturunkan.
# Pakai: deploy/rollback.sh [folder-rilis]
set -euo pipefail
. "$(cd "$(dirname "$0")" && pwd)/lib.sh"
current="$(readlink "$APP_ROOT/current")"
target="${1:-$(ls -1d "$APP_ROOT"/releases/* | sort | awk -v c="$current" '$0 < c' | tail -1)}"
[ -n "$target" ] && [ -d "$target" ] || { echo "Tidak ada rilis sebelumnya." >&2; exit 1; }
activate "$target"
echo "Aktif: $target"
