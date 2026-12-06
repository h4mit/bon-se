#!/bin/sh
# Renders the browser security headers that nginx.conf includes in every SPA
# location. It runs from /docker-entrypoint.d before nginx starts, so each
# environment can allow its own widget CDN/RUM origins without rebuilding.
#
# The CSP is served as a header (not <meta>) because frame-ancestors, the
# clickjacking control, is ignored inside <meta>. Invalid configuration aborts
# the container start instead of silently serving a weaker policy.
set -eu
# Wildcard sources such as https://*.cdn.example must not be glob-expanded.
set -f

output=${METABASE_SECURITY_HEADERS_OUTPUT:-/etc/nginx/conf.d/metabase-security-headers.inc}
profile=${METABASE_CSP_PROFILE:-portal}

fail() {
   echo "render-security-headers: $1" >&2
   exit 1
}

# Accepts a scheme://host[:port] source list separated by commas or spaces.
# Paths, quotes, semicolons and CSP keywords are rejected so an environment
# value can neither weaken the policy nor inject another directive/header.
origins() {
   name=$1
   value=$2
   result=''
   for item in $(printf '%s' "$value" | tr ',' ' '); do
      if ! printf '%s' "$item" |
         grep -Eq '^https?://(\*\.)?[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*(:[0-9]{1,5})?/?$'; then
         fail "$name contains an invalid origin: $item"
      fi
      result="$result ${item%/}"
   done
   printf '%s' "$result"
}

widget_origins=$(origins METABASE_CSP_WIDGET_ORIGINS "${METABASE_CSP_WIDGET_ORIGINS:-}")
connect_origins=$(origins METABASE_CSP_CONNECT_ORIGINS "${METABASE_CSP_CONNECT_ORIGINS:-}")
frame_origins=$(origins METABASE_CSP_FRAME_ORIGINS "${METABASE_CSP_FRAME_ORIGINS:-}")
frame_ancestors=$(origins METABASE_CSP_FRAME_ANCESTORS "${METABASE_CSP_FRAME_ANCESTORS:-}")

rum_origin=''
if [ "${ELASTIC_RUM_ENABLED:-false}" = 'true' ] && [ -n "${ELASTIC_RUM_SERVER_URL:-}" ]; then
   rum_origin=$(printf '%s' "$ELASTIC_RUM_SERVER_URL" |
      sed -nE 's#^(https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?)(/.*)?$#\1#p')
   [ -n "$rum_origin" ] || fail "ELASTIC_RUM_SERVER_URL is not an http(s) URL"
   rum_origin=" $rum_origin"
fi

case "$profile" in
   portal)
      worker_sources="'self'"
      ;;
   control)
      # Redoc (widget docs) runs its search index in a blob: worker.
      worker_sources="'self' blob:"
      ;;
   *)
      fail "METABASE_CSP_PROFILE must be portal or control"
      ;;
esac

# Widgets are remote custom elements, so their CDN may serve scripts, styles,
# fonts, images and release metadata. style-src keeps 'unsafe-inline': Angular
# component styles, remote widget global CSS and Redoc are injected as <style>
# elements. Scripts stay strict: no inline code, eval or inline handlers.
csp="default-src 'self'"
csp="$csp; base-uri 'self'"
csp="$csp; object-src 'none'"
csp="$csp; frame-ancestors 'self'$frame_ancestors"
csp="$csp; script-src 'self'$widget_origins"
csp="$csp; style-src 'self' 'unsafe-inline'$widget_origins"
# Portal data (service icons, page backgrounds, action-bar icons) may point
# to any HTTPS image host and is not validated to same-origin, so images stay
# open to https:. Scripts, frames and fetches remain allow-listed.
csp="$csp; img-src 'self' data: blob: https:$widget_origins"
csp="$csp; font-src 'self' data:$widget_origins"
csp="$csp; media-src 'self' data: blob:"
# data:/blob: only read content the page already holds (Teyf icons are inlined
# as data: URLs in the widget runtime), so they cannot exfiltrate anything.
csp="$csp; connect-src 'self' data: blob:$widget_origins$connect_origins$rum_origin"
csp="$csp; frame-src 'self'$frame_origins"
csp="$csp; worker-src $worker_sources"
csp="$csp; manifest-src 'self'"

# X-Frame-Options cannot list origins. With extra frame ancestors (the
# Control Portal page preview), CSP frame-ancestors alone governs framing;
# otherwise both headers say same-origin only.
frame_options=''
if [ -z "$frame_ancestors" ]; then
   frame_options='add_header X-Frame-Options "SAMEORIGIN" always;'
fi

mkdir -p "$(dirname "$output")"
cat > "$output" <<EOF
add_header Content-Security-Policy "$csp" always;
$frame_options
add_header Cross-Origin-Resource-Policy "same-origin" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
EOF
