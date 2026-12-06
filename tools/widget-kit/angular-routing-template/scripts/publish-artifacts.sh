#!/usr/bin/env bash

set -Eeuo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

BUMP_TYPE="${1:-patch}"
case "$BUMP_TYPE" in
   patch|minor|major) ;;
   *)
      echo "Usage: $0 [patch|minor|major]" >&2
      exit 2
      ;;
esac

PUBLISH_STEP="${PUBLISH_STEP:-all}"
case "$PUBLISH_STEP" in
   all|build|upload) ;;
   *) echo "PUBLISH_STEP must be all, build or upload" >&2; exit 2 ;;
esac

if [[ "$PUBLISH_STEP" != build ]]; then
   if [[ "${CI:-}" != true && -f .env.release ]]; then
      if [[ "$OSTYPE" != msys* && "$OSTYPE" != cygwin* ]]; then
         mode="$(stat -c '%a' .env.release 2>/dev/null || stat -f '%Lp' .env.release)"
         [[ "$mode" == 600 ]] || { echo 'Run chmod 600 .env.release' >&2; exit 1; }
      fi
      # shellcheck disable=SC1091
      source .env.release
   fi
   : "${WIDGET_ARTIFACTS_URL:?Set the HTTPS artifact repository URL}"
   : "${WIDGET_ARTIFACTS_USER:?Set the artifact repository username}"
   : "${WIDGET_ARTIFACTS_PASSWORD:?Set the artifact repository password}"
   if [[ ! "$WIDGET_ARTIFACTS_URL" =~ ^https://[^/@?#[:space:]]+(/[^?#[:space:]]*)?$ ]]; then
      echo 'Use an HTTPS repository URL without embedded credentials, query or fragment' >&2
      exit 1
   fi
   tls_args=()
   if [[ -n "${WIDGET_CA_FILE:-}" ]]; then
      [[ -r "$WIDGET_CA_FILE" ]] || { echo 'WIDGET_CA_FILE is unreadable' >&2; exit 1; }
      tls_args+=(--cacert "$WIDGET_CA_FILE")
   fi
fi

LOCK_DIR=".publish-artifacts.lock"
if ! mkdir "$LOCK_DIR" 2>/dev/null; then
   echo "Another artifact publication is already running" >&2
   exit 1
fi

cleanup() {
   local status=$?
   if [[ "$status" -ne 0 && "${ARTIFACTS_PACKED:-0}" -eq 0 ]]; then
      cp "$BACKUP_DIR/package.json" package.json
      cp "$BACKUP_DIR/widget.manifest.json" widget.manifest.json
      echo "Build failed; restored the previous version" >&2
   fi
   rm -f \
      "$BACKUP_DIR/package.json" \
      "$BACKUP_DIR/widget.manifest.json"
   rmdir "$BACKUP_DIR" 2>/dev/null || true
   rmdir "$LOCK_DIR" 2>/dev/null || true
   exit "$status"
}
trap cleanup EXIT

BACKUP_DIR="$(mktemp -d /tmp/widget-artifact-release.XXXXXX)"
cp package.json widget.manifest.json "$BACKUP_DIR/"
ARTIFACTS_PACKED=0

if [[ "$PUBLISH_STEP" != "upload" ]]; then
   node scripts/publish-widget.mjs bump "$BUMP_TYPE"
   pnpm run build
fi
ARTIFACTS_PACKED=1

# Names come from the manifest, like `publish-widget.mjs pack`, so they always
# match the files in release/.
manifest_field() {
   sed -n "s/.*\"$1\": *\"\([^\"]*\)\".*/\1/p" widget.manifest.json | head -n 1
}
VERSION="$(manifest_field version)"
WIDGET_NAME="$(manifest_field elementTag)"
WIDGET_NAME="${WIDGET_NAME#b3w-}"
if [[ -z "$VERSION" || -z "$WIDGET_NAME" ]]; then
   echo "Could not read version/elementTag from widget.manifest.json" >&2
   exit 1
fi
PREFIX="${WIDGET_NAME}-${VERSION}"
if [[ "$PUBLISH_STEP" == build ]]; then
   echo "Build complete: ${WIDGET_NAME}@${VERSION}"
   exit 0
fi

DESTINATION="${WIDGET_ARTIFACTS_URL%/}/${WIDGET_NAME}/${VERSION}"

request() {
   local credential="${WIDGET_ARTIFACTS_USER}:${WIDGET_ARTIFACTS_PASSWORD}"
   if [[ "$credential" == *$'\n'* || "$credential" == *$'\r'* ]]; then
      echo 'Artifact credentials must be a single line' >&2
      return 1
   fi
   credential="${credential//\\/\\\\}"
   credential="${credential//\"/\\\"}"
   printf 'user = "%s"\n' "$credential" | curl --config - --proto '=https' --globoff "${tls_args[@]}" "$@"
}

upload_artifact() {
   local local_file="$1"
   local remote_url="$2"
   local expected_hash
   local actual_hash
   local status
   local download

   expected_hash="$(sha256sum "$local_file" | cut -d' ' -f1)"
   download="$(mktemp /tmp/widget-artifact-download.XXXXXX)"
   status="$(
      request \
         --silent \
         --show-error \
         --output "$download" \
         --write-out '%{http_code}' \
         "$remote_url"
   )"

   if [[ "$status" == "200" ]]; then
      actual_hash="$(sha256sum "$download" | cut -d' ' -f1)"
      rm -f "$download"
      if [[ "$actual_hash" != "$expected_hash" ]]; then
         echo "Remote artifact exists with different content: ${remote_url}" >&2
         return 1
      fi
      echo "Already published ${remote_url}"
      return
   fi
   rm -f "$download"

   if [[ "$status" != "404" ]]; then
      echo "Repository returned HTTP ${status} while checking ${remote_url}" >&2
      return 1
   fi

   request \
      --fail --output /dev/null \
      --show-error \
      --silent \
      --retry 3 \
      --retry-all-errors \
      --connect-timeout 10 \
      --max-time 300 \
      --upload-file "$local_file" \
      "$remote_url"

   download="$(mktemp /tmp/widget-artifact-verify.XXXXXX)"
   request \
      --fail \
      --show-error \
      --silent \
      --output "$download" \
      "$remote_url"
   actual_hash="$(sha256sum "$download" | cut -d' ' -f1)"
   rm -f "$download"
   if [[ "$actual_hash" != "$expected_hash" ]]; then
      echo "Checksum verification failed: ${remote_url}" >&2
      return 1
   fi
   echo "Published and verified ${remote_url}"
}


for FILE in \
   "${PREFIX}.fa.js" \
   "${PREFIX}.en.js" \
   "${PREFIX}.release.json"
do
   LOCAL_FILE="release/${FILE}"
   if [[ ! -f "$LOCAL_FILE" ]]; then
      echo "Missing ${LOCAL_FILE}" >&2
      exit 1
   fi
   upload_artifact "$LOCAL_FILE" "${DESTINATION}/${FILE}"
done

echo "Release complete: ${WIDGET_NAME}@${VERSION}"
