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

if [[ ! -f .env.release ]]; then
   echo "Missing .env.release" >&2
   exit 1
fi

# Windows file permissions are ACLs that Git Bash always reports as 644, so
# the owner-only check runs on Linux and macOS.
if [[ "$OSTYPE" != msys* && "$OSTYPE" != cygwin* ]]; then
   ENV_MODE="$(stat -c '%a' .env.release 2>/dev/null || stat -f '%Lp' .env.release 2>/dev/null || true)"
   if [[ "$ENV_MODE" != "600" ]]; then
      echo "Refusing to use .env.release with permissions ${ENV_MODE:-unknown}; run: chmod 600 .env.release" >&2
      exit 1
   fi
fi

set -a
# shellcheck disable=SC1091
source .env.release
set +a

NEXUS_URL="${NEXUS_WIDGETS_URL:-${NPM_CONFIG_REGISTRY:-}}"
if [[ -z "$NEXUS_URL" ]]; then
   echo "Set NEXUS_WIDGETS_URL in .env.release" >&2
   exit 1
fi
if [[ -z "${NEXUS_USERNAME:-}" || -z "${NEXUS_PASSWORD:-}" ]]; then
   echo "Set NEXUS_USERNAME and NEXUS_PASSWORD in .env.release" >&2
   exit 1
fi
if [[ "$NEXUS_URL" != https://* ]]; then
   echo "NEXUS_WIDGETS_URL must use HTTPS" >&2
   exit 1
fi

# Nexus uses the company certificate shipped in certificates/; NEXUS_CA_CERT
# overrides it for another server.
NEXUS_CA_CERT="${NEXUS_CA_CERT:-$PROJECT_ROOT/certificates/fam-root-ca.crt}"
if [[ ! -r "$NEXUS_CA_CERT" ]]; then
   echo "NEXUS_CA_CERT is not readable: ${NEXUS_CA_CERT}" >&2
   exit 1
fi

LOCK_DIR=".publish-nexus.lock"
if ! mkdir "$LOCK_DIR" 2>/dev/null; then
   echo "Another Nexus publication is already running" >&2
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

BACKUP_DIR="$(mktemp -d /tmp/widget-nexus-release.XXXXXX)"
cp package.json widget.manifest.json "$BACKUP_DIR/"
ARTIFACTS_PACKED=0

# PUBLISH_STEP=build runs bump + build only (needs node); PUBLISH_STEP=upload
# uploads release/ only (needs curl, no node). Default runs both.
PUBLISH_STEP="${PUBLISH_STEP:-all}"
case "$PUBLISH_STEP" in
   all|build|upload) ;;
   *)
      echo "PUBLISH_STEP must be all, build or upload" >&2
      exit 2
      ;;
esac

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
WIDGET_NAME="${WIDGET_NAME#mbw-}"
if [[ -z "$VERSION" || -z "$WIDGET_NAME" ]]; then
   echo "Could not read version/elementTag from widget.manifest.json" >&2
   exit 1
fi
PREFIX="${WIDGET_NAME}-${VERSION}"
DESTINATION="${NEXUS_URL%/}/${WIDGET_NAME}/${VERSION}"

upload_artifact() {
   local local_file="$1"
   local remote_url="$2"
   local expected_hash
   local actual_hash
   local status
   local download

   expected_hash="$(sha256sum "$local_file" | cut -d' ' -f1)"
   download="$(mktemp /tmp/widget-nexus-download.XXXXXX)"
   status="$(
      curl \
         --cacert "$NEXUS_CA_CERT" \
         --silent \
         --show-error \
         --user "${NEXUS_USERNAME}:${NEXUS_PASSWORD}" \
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
      echo "Nexus returned HTTP ${status} while checking ${remote_url}" >&2
      return 1
   fi

   curl \
      --cacert "$NEXUS_CA_CERT" \
      --fail-with-body \
      --show-error \
      --silent \
      --retry 3 \
      --retry-all-errors \
      --connect-timeout 10 \
      --max-time 300 \
      --user "${NEXUS_USERNAME}:${NEXUS_PASSWORD}" \
      --upload-file "$local_file" \
      "$remote_url"

   download="$(mktemp /tmp/widget-nexus-verify.XXXXXX)"
   curl \
      --cacert "$NEXUS_CA_CERT" \
      --fail \
      --show-error \
      --silent \
      --user "${NEXUS_USERNAME}:${NEXUS_PASSWORD}" \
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

if [[ "$PUBLISH_STEP" == "build" ]]; then
   echo "Build complete: ${WIDGET_NAME}@${VERSION}"
   exit 0
fi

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
