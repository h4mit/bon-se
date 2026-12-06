import { Injectable } from '@angular/core';

const INTRO_VERSION = 'v1';

@Injectable({ providedIn: 'root' })
export class PortalIntroStateService {
   private readonly seen = new Set<string>();

   hasSeen(portalName: string): boolean {
      const key = this.key(portalName);
      if (this.seen.has(key)) return true;
      try {
         if (globalThis.localStorage?.getItem(key) === 'seen') return true;
      } catch {
         // Safari can deny storage access in private or hardened contexts.
      }
      if (typeof document === 'undefined') return false;
      const cookie = `${this.cookieKey(portalName)}=seen`;
      return document.cookie.split(';').some(value => value.trim() === cookie);
   }

   markSeen(portalName: string): void {
      const key = this.key(portalName);
      this.seen.add(key);
      try {
         globalThis.localStorage?.setItem(key, 'seen');
      } catch {
         // The first-party cookie below keeps the flag persistent when storage fails.
      }
      if (typeof document !== 'undefined') {
         const secure =
            globalThis.location?.protocol === 'https:' ? '; Secure' : '';
         document.cookie = `${this.cookieKey(portalName)}=seen; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
      }
   }

   private key(portalName: string): string {
      return `metabase:portal-intro:${INTRO_VERSION}:${portalName}`;
   }

   private cookieKey(portalName: string): string {
      return `metabase_portal_intro_${INTRO_VERSION}_${encodeURIComponent(portalName)}`;
   }
}
