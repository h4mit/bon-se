import { computed, inject, Injectable, signal } from '@angular/core';
import { RuntimeConfigService } from '@bon3/core';
import type {
   PortalSessionReference,
   PortalUserProfile
} from '../types/portal-auth.service.types';
import { readSessionCsrf } from '../utils/portal-viewer';

@Injectable({ providedIn: 'root' })
export class PortalSessionReferenceService {
   private readonly runtime = inject(RuntimeConfigService);
   private readonly reference = signal<PortalSessionReference | null>(null);

   readonly token = computed(() => {
      const reference = this.reference();
      return reference &&
         reference.portalName === this.runtime.config().tenantId.toLowerCase()
         ? reference.token
         : null;
   });

   invalidateChangedSession(): void {
      const current = this.reference();
      if (current && current.csrf !== readSessionCsrf())
         this.reference.set(null);
   }

   /** Accept a profile only while it still belongs to the request's session. */
   update(profile: PortalUserProfile | null, csrf: string | null): void {
      const current = this.reference();
      if (
         !csrf ||
         !profile?.phone ||
         !profile.portalName ||
         csrf !== readSessionCsrf()
      ) {
         this.reference.set(null);
      } else if (
         !current ||
         current.csrf !== csrf ||
         current.portalName !== profile.portalName ||
         current.phone !== profile.phone
      ) {
         this.reference.set({
            csrf,
            portalName: profile.portalName,
            phone: profile.phone,
            token: this.newToken()
         });
      }
   }

   current(portalName: string, rotate: boolean): string | null {
      const current = this.reference();
      if (
         !current ||
         current.csrf !== readSessionCsrf() ||
         current.portalName !== portalName.toLowerCase() ||
         !this.token()
      )
         return null;
      if (rotate) {
         const token = this.newToken();
         this.reference.set({ ...current, token });
         return token;
      }
      return current.token;
   }

   private newToken(): string {
      const random = crypto.getRandomValues(new Uint8Array(16));
      const hex = Array.from(random, byte =>
         byte.toString(16).padStart(2, '0')
      ).join('');
      return `b3ref_${hex}`;
   }
}
