/**
 * Origin of a portal's own domain (from the portal catalog), with this page's
 * protocol; null when the portal has no domain. Locally, give the portal the
 * dev server's host as its domain (e.g. `127.0.0.1:4200`).
 */
export function portalOrigin(
   domains: readonly string[] | undefined
): string | null {
   const domain = domains?.map(value => value.trim()).find(Boolean);
   if (!domain || typeof window === 'undefined') return null;
   return `${window.location.protocol}//${domain}`;
}
