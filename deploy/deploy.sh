#!/usr/bin/env bash
# Merilis satu ref Git: bangun, cadangkan, migrasi, aktifkan, periksa; kembali ke rilis lama bila gagal.
# Pakai: REPO_URL=<url> deploy/deploy.sh [ref]   (bawaan: main)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
. "$here/lib.sh"
ref="${1:-main}"
ENV_FILE="${ENV_FILE:-$APP_ROOT/shared/.env}"
[ -f "$ENV_FILE" ] || { echo "Berkas lingkungan tidak ada: $ENV_FILE" >&2; exit 1; }
set -a; . "$ENV_FILE"; set +a

repo="$APP_ROOT/repo.git"
[ -d "$repo" ] || git clone --quiet --mirror "${REPO_URL:?REPO_URL wajib pada rilis pertama}" "$repo"
git -C "$repo" fetch --quiet --prune
sha="$(git -C "$repo" rev-parse --short "$ref^{commit}")"
release="$APP_ROOT/releases/$(date +%Y%m%d-%H%M%S)-$sha"
previous="$(readlink "$APP_ROOT/current" || true)"

echo "== siapkan $release"
mkdir -p "$release" "${UPLOAD_DIR:?UPLOAD_DIR wajib diisi}"
git -C "$repo" archive "$sha" | tar -x -C "$release"
cd "$release"
# devDependencies diperlukan untuk build dan menjalankan worker (tsx).
pnpm install --frozen-lockfile --prod=false
pnpm build

echo "== cadangan sebelum migrasi"
APP_ROOT="$APP_ROOT" ENV_FILE="$ENV_FILE" "$here/backup.sh"

echo "== migrasi"
pnpm --filter @kosttertib/web db:migrate

echo "== aktifkan"
if activate "$release"; then
  echo "Rilis $sha aktif."
else
  if [ -n "$previous" ]; then
    echo "Kembali ke $previous (skema basis data tidak diturunkan)." >&2
    activate "$previous" || echo "Rilis lama juga tidak sehat; periksa log." >&2
  fi
  exit 1
fi
