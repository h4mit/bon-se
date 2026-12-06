/**
 * URL of a control API path. The browser always talks to its own origin;
 * the dev servers proxy `/api` to Control (`proxy.conf.json`) and native apps
 * load the portal from its server URL, so no host or port is chosen here.
 * Also re-exported by `@metabase-workspace/control/client`.
 */
export function metabaseApiUrl(path: string): string {
   return `/api${path.startsWith('/') ? path : `/${path}`}`;
}
