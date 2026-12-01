#!/bin/sh
# Stratified Advisory Design System — Remote Installer
# Usage:
#   curl -fsSL https://sidc.ai/stratified/install.sh | sh
#
# Environment overrides (optional):
#   STRATIFIED_BASE_URL  default: https://sidc.ai/stratified
#   STRATIFIED_HOME      default: $HOME/.stratified

set -eu

BASE_URL="${STRATIFIED_BASE_URL:-https://sidc.ai/stratified}"
ARCHIVE_URL="$BASE_URL/downloads/stratified-design-package.tar.gz"
EXPECTED_SHA256="80f6f2fa0636f085bf1b5edecd0a1fedcf68192ff5763cdcfbabf1f67f5ecbd8"

TMP_DIR=$(mktemp -d "${TMPDIR:-/tmp}/stratified-install.XXXXXX")
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT INT TERM

ARCHIVE_PATH="$TMP_DIR/stratified-design-package.tar.gz"

echo "=== Downloading Stratified Design Package ==="
echo "Source : $ARCHIVE_URL"
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$ARCHIVE_URL" -o "$ARCHIVE_PATH"
elif [ -x /usr/bin/curl ]; then
  /usr/bin/curl -fsSL "$ARCHIVE_URL" -o "$ARCHIVE_PATH"
elif command -v wget >/dev/null 2>&1; then
  wget -qO "$ARCHIVE_PATH" "$ARCHIVE_URL"
elif command -v python3 >/dev/null 2>&1; then
  python3 -c 'import sys,urllib.request; urllib.request.urlretrieve(sys.argv[1], sys.argv[2])' "$ARCHIVE_URL" "$ARCHIVE_PATH"
else
  echo "Error: curl, wget, or python3 is required to download $ARCHIVE_URL." >&2
  exit 1
fi

echo "=== Verifying SHA-256 checksum ==="
if command -v shasum >/dev/null 2>&1; then
  ACTUAL_SHA256=$(shasum -a 256 "$ARCHIVE_PATH" | awk '{print $1}')
elif command -v sha256sum >/dev/null 2>&1; then
  ACTUAL_SHA256=$(sha256sum "$ARCHIVE_PATH" | awk '{print $1}')
else
  ACTUAL_SHA256=$(python3 -c 'import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())' "$ARCHIVE_PATH")
fi

if [ "$ACTUAL_SHA256" != "$EXPECTED_SHA256" ]; then
  echo "Error: SHA-256 mismatch!" >&2
  echo "  Expected: $EXPECTED_SHA256" >&2
  echo "  Actual  : $ACTUAL_SHA256" >&2
  exit 1
fi
echo "Checksum verified: $ACTUAL_SHA256"

tar -xzf "$ARCHIVE_PATH" -C "$TMP_DIR"
sh "$TMP_DIR/stratified-design-package/install-local.sh"
