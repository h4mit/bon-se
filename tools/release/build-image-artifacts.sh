#!/usr/bin/env bash
# Builds one application and lays out the files its runtime image copies, so
# the Dockerfiles and CI produce the same image content:
#   portal-shell, metabase-control-portal -> <out>/browser/
#   metabase-control                      -> <out>/app/ (src/, node_modules/)
#
# CI runs `ci` on the runner, with the pnpm store in the runner cache
# directory, and hands <out> to `docker build` as the `artifacts` context.
# The Dockerfiles run `build` and `runtime-dependencies` in their own stages.
#
#   build-image-artifacts.sh ci <project> <out>
#   build-image-artifacts.sh build <project> <configuration> <out>
#   build-image-artifacts.sh runtime-dependencies <out>
#
# `ci` and `runtime-dependencies` need PNPM_STORE_DIR.
set -euo pipefail

usage() {
   sed -n '10,13p' "$0" | sed 's/^# *//' >&2
   exit 2
}

require_store() {
   if [[ -z "${PNPM_STORE_DIR:-}" ]]; then
      echo 'PNPM_STORE_DIR is required' >&2
      exit 2
   fi
}

build() {
   local project="$1"
   local configuration="$2"
   local out="$3"

   mkdir -p "$out"
   pnpm exec nx build "$project" --configuration="$configuration" --skip-nx-cache

   case "$project" in
      portal-shell | metabase-control-portal)
         cp -a "dist/apps/$project/browser" "$out/browser"
         # Precompress text assets for nginx gzip_static (-n: reproducible
         # output). /config is excluded because deployments may replace
         # runtime JSON there, and a stale .gz sibling would then be served.
         find "$out/browser" -type f \
            -not -path '*/config/*' -size +1k \
            \( -name '*.js' -o -name '*.mjs' -o -name '*.css' -o -name '*.html' \
            -o -name '*.json' -o -name '*.svg' -o -name '*.webmanifest' \
            -o -name '*.txt' \) \
            -exec gzip -9 -k -n {} +
         ;;
      metabase-control)
         local libs="$out/app/node_modules/@metabase-workspace/control"
         mkdir -p "$libs"
         cp -a dist/apps/metabase-control/src "$out/app/src"
         cp -a dist/libs/control/contracts "$libs/contracts"
         cp -a dist/libs/control/validators "$libs/validators"
         ;;
      *)
         echo "No image layout for project: $project" >&2
         exit 2
         ;;
   esac
}

# The flat (hoisted) production node_modules of the workspace, installed in a
# scratch directory so the full install in the checkout stays untouched.
# Install scripts are skipped: the runner has no GitHub access and the backend
# needs no native postinstall step.
runtime_dependencies() {
   local out="$1"
   local scratch

   require_store
   scratch="$(mktemp -d)"
   mkdir -p "$scratch/certificates" "$scratch/tools/workspace-tools" "$out/app"
   if [[ -e "$out/app/node_modules" ]]; then
      echo "$out/app/node_modules already exists" >&2
      exit 1
   fi
   cp package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc "$scratch/"
   cp certificates/fam-root-ca.crt "$scratch/certificates/"
   cp tools/workspace-tools/package.json "$scratch/tools/workspace-tools/"
   (
      cd "$scratch"
      pnpm install --prod --frozen-lockfile --ignore-scripts --store-dir "$PNPM_STORE_DIR"
   )
   mv "$scratch/node_modules" "$out/app/node_modules"
   rm -rf "$scratch"
}

ci() {
   local project="$1"
   local out="$2"
   local pnpm_version

   require_store
   # Exactly the pnpm of package.json#packageManager: never "latest", which
   # Nexus can list before it serves the tarball.
   pnpm_version="$(node -p "require('./package.json').packageManager.split('@')[1]")"
   npm install --prefix /tmp/pnpm --prefer-offline --no-audit --no-fund "pnpm@${pnpm_version}" >/dev/null
   export PATH="/tmp/pnpm/node_modules/.bin:$PATH"

   rm -rf "$out"
   pnpm install --frozen-lockfile --ignore-scripts --store-dir "$PNPM_STORE_DIR"
   # Dependencies first: build adds the workspace libraries to node_modules.
   if [[ "$project" == "metabase-control" ]]; then
      runtime_dependencies "$out"
   fi
   build "$project" production "$out"
}

case "${1:-}" in
   ci)
      [[ $# -eq 3 ]] || usage
      ci "$2" "$3"
      ;;
   build)
      [[ $# -eq 4 ]] || usage
      build "$2" "$3" "$4"
      ;;
   runtime-dependencies)
      [[ $# -eq 2 ]] || usage
      runtime_dependencies "$2"
      ;;
   *)
      usage
      ;;
esac
