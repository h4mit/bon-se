#!/usr/bin/env bash
set -euo pipefail
umask 077

case "${1:-}" in
   bon3|bon3-partner) export APP_PORTAL="$1" ;;
   *) echo 'Expected a Bon3 Android portal.' >&2; exit 2 ;;
esac
if [[ "$(git rev-parse HEAD)" != "${CI_COMMIT_SHA:?}" ]] || ! git diff --quiet "$CI_COMMIT_SHA" --; then
   echo 'The checkout must match the pipeline commit.' >&2
   exit 1
fi
: "${APP_SERVER_URL:?}" "${BON3_ANDROID_KEY_ALIAS:?}" "${BON3_ANDROID_KEY_PASSWORD:?}"
: "${BON3_ANDROID_KEYSTORE_PASSWORD:?}" "${BON3_ANDROID_CERT_SHA256:?}"
expected=${BON3_ANDROID_CERT_SHA256//:/}
expected=${expected,,}
[[ "$expected" =~ ^[0-9a-f]{64}$ ]] || { echo 'Invalid upload certificate SHA-256.' >&2; exit 1; }
encoded_key=${BON3_ANDROID_KEYSTORE_B64_FILE:?}
unset BON3_ANDROID_KEYSTORE_B64_FILE BON3_ANDROID_KEYSTORE
export APP_DEVELOPMENT_MODE=false

(
   unset BON3_ANDROID_KEYSTORE_PASSWORD BON3_ANDROID_KEY_ALIAS BON3_ANDROID_KEY_PASSWORD
   if [[ -n "${NPM_CONFIG_FILE:-}" ]]; then export NPM_CONFIG_USERCONFIG="$NPM_CONFIG_FILE"; fi
   if [[ -n "${NPM_CA_FILE:-}" ]]; then export NODE_EXTRA_CA_CERTS="$NPM_CA_FILE"; fi
   pnpm install --frozen-lockfile
)

key_dir=$(mktemp -d)
trap 'rm -rf -- "$key_dir"' EXIT
export BON3_ANDROID_KEYSTORE="$key_dir/upload.keystore"
base64 --decode < "$encoded_key" > "$BON3_ANDROID_KEYSTORE"
key_signer=$(keytool -exportcert -alias "$BON3_ANDROID_KEY_ALIAS" -keystore "$BON3_ANDROID_KEYSTORE" \
   -storepass:env BON3_ANDROID_KEYSTORE_PASSWORD | sha256sum | cut -d' ' -f1)
if [[ "$key_signer" != "$expected" ]]; then
   echo 'Unexpected Android keystore certificate.' >&2
   exit 1
fi
pnpm run android:release

apk=android/app/build/outputs/apk/release/app-release.apk
aab=android/app/build/outputs/bundle/release/app-release.aab
apk_signer=$(apksigner verify --print-certs "$apk" | awk -F': ' '/^Signer #[0-9]+ certificate SHA-256 digest:/ {print $2}')
if [[ "$apk_signer" != "$expected" ]]; then
   echo 'Unexpected Android APK certificate.' >&2
   exit 1
fi
if ! jarsigner -verify -strict -keystore "$BON3_ANDROID_KEYSTORE" -storepass:env BON3_ANDROID_KEYSTORE_PASSWORD \
      "$aab" "$BON3_ANDROID_KEY_ALIAS" > "$key_dir/bundle-verification.log" 2>&1; then
   cat "$key_dir/bundle-verification.log" >&2
   exit 1
fi
printf 'Verified APK and AAB upload certificate SHA-256 %s\n' "$expected"

mkdir -p android-release
cp "$apk" "$aab" android-release/
(cd android-release && sha256sum app-release.apk app-release.aab > SHA256SUMS)
