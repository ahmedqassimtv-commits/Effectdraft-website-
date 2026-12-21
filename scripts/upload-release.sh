#!/usr/bin/env bash
# Upload real installers to the private R2 bucket and point
# releases/latest.json at them. Launch-time only: never upload fake files.
#
# Usage:
#   scripts/upload-release.sh <version> <win-installer> [mac-installer]
# Example:
#   scripts/upload-release.sh 1.0 EffectDraftSuite-win.exe EffectDraftSuite-mac.dmg
#
# Requires: wrangler logged in (or CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID),
# python3, sha256sum (or shasum on macOS).
set -euo pipefail

BUCKET="effectdraft-downloads"
VERSION="${1:?usage: upload-release.sh <version> <win-installer> [mac-installer]}"
WIN_FILE="${2:?usage: upload-release.sh <version> <win-installer> [mac-installer]}"
MAC_FILE="${3:-}"

sha256_of() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    shasum -a 256 "$1" | awk '{print $1}'
  fi
}

# Refuse missing or empty files: a placeholder must never reach the bucket.
for f in "$WIN_FILE" ${MAC_FILE:+"$MAC_FILE"}; do
  [ -s "$f" ] || { echo "error: $f missing or empty" >&2; exit 1; }
done

WIN_NAME="$(basename "$WIN_FILE")"
WIN_KEY="releases/$VERSION/$WIN_NAME"
WIN_SHA="$(sha256_of "$WIN_FILE")"

echo "uploading $WIN_FILE -> r2://$BUCKET/$WIN_KEY (sha256 $WIN_SHA)"
npx wrangler r2 object put "$BUCKET/$WIN_KEY" --file "$WIN_FILE" --remote

MAC_JSON=""
if [ -n "$MAC_FILE" ]; then
  MAC_NAME="$(basename "$MAC_FILE")"
  MAC_KEY="releases/$VERSION/$MAC_NAME"
  MAC_SHA="$(sha256_of "$MAC_FILE")"
  echo "uploading $MAC_FILE -> r2://$BUCKET/$MAC_KEY (sha256 $MAC_SHA)"
  npx wrangler r2 object put "$BUCKET/$MAC_KEY" --file "$MAC_FILE" --remote
  MAC_JSON=", \"mac\": {\"key\": \"$MAC_KEY\", \"filename\": \"$MAC_NAME\", \"version\": \"$VERSION\", \"sha256\": \"$MAC_SHA\"}"
fi

# Manifest format matches src/worker.js (releases/latest.json reader).
MANIFEST="$(mktemp)"
trap 'rm -f "$MANIFEST"' EXIT
printf '{"win": {"key": "%s", "filename": "%s", "version": "%s", "sha256": "%s"}%s}\n' \
  "$WIN_KEY" "$WIN_NAME" "$VERSION" "$WIN_SHA" "$MAC_JSON" > "$MANIFEST"
python3 -m json.tool "$MANIFEST" >/dev/null

echo "uploading releases/latest.json"
npx wrangler r2 object put "$BUCKET/releases/latest.json" \
  --file "$MANIFEST" --content-type application/json --remote

echo "done: version $VERSION is live for signed-in subscribers."
echo "verify: sign in at https://get.effectdraft.com and download once."
