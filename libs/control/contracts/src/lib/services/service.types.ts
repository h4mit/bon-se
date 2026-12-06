/** HTTP methods a service may expose to widgets through the proxy. */
export const SERVICE_METHODS = [
   'GET',
   'POST',
   'PUT',
   'PATCH',
   'DELETE'
] as const;

/** Statuses an administrator may set; `archived` is read-only legacy data. */
export const SERVICE_WRITABLE_STATUSES = ['active', 'paused'] as const;

/**
 * A service key doubles as the proxy path segment (`/api/{key}/...`), so it
 * follows the same rule the proxy enforces on incoming requests.
 */
export const SERVICE_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

/**
 * First `/api` path segments the control API serves itself; a service with
 * one of these keys would be shadowed by, or shadow, those routes. Express
 * matches routes case-insensitively, so compare in lower case.
 */
export const SERVICE_RESERVED_KEYS: readonly string[] = [
   'admin',
   'assets',
   'auth',
   'docs',
   'docs-json',
   'en',
   'example',
   'fa',
   'healthz',
   'portal',
   'readyz'
];

export function isReservedServiceKey(key: string): boolean {
   return SERVICE_RESERVED_KEYS.includes(key.toLowerCase());
}
