import { RuntimeConfig } from '@metabase-workspace/meta/core';

export function canonicalOrigin(doc: Document, domains?: string[]): string {
   const currentOrigin = doc.location.origin;
   const currentHostname = doc.location.hostname.toLowerCase();
   const configuredDomains = (domains ?? [])
      .map(domain => domain.trim().toLowerCase())
      .filter(Boolean);
   return !configuredDomains.length ||
      configuredDomains.includes(currentHostname)
      ? currentOrigin
      : `https://${configuredDomains[0]}`;
}

export function canonicalPath(doc: Document, config: RuntimeConfig): string {
   const portalRoot = `/${encodeURIComponent(config.tenantId)}/${encodeURIComponent(config.locale)}`;
   const path = doc.location.pathname || `${portalRoot}/`;
   return path === portalRoot || path.startsWith(`${portalRoot}/`)
      ? path
      : `${portalRoot}/`;
}

export function portalAssetUrl(doc: Document, value?: string): string | null {
   const asset = value?.trim();
   if (!asset) return null;
   if (asset.startsWith('/') || /^https?:\/\//i.test(asset)) {
      try {
         const url = new URL(asset, doc.location.origin);
         return url.origin === doc.location.origin ? url.href : null;
      } catch {
         return null;
      }
   }
   return new URL(
      `/api/assets/${encodeURIComponent(asset)}`,
      doc.location.origin
   ).href;
}
