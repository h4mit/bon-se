import type {
   PortalAuthPresentation,
   AuthConfigResponse,
   AuthConfigEnvelope,
   PortalAuthConfigStatus
} from '../types/portal-auth-presentation.service.types';
import {
   HttpClient,
   HttpContext,
   HttpErrorResponse
} from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import {
   metabaseApiUrl,
   SKIP_ERROR_TOAST,
   SKIP_GLOBAL_LOADING
} from '@metabase-workspace/meta/core';

import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PortalAuthPresentationService {
   private readonly http = inject(HttpClient);
   private readonly title = inject(Title);
   private readonly state = signal<PortalAuthPresentation>(
      this.fallback('', 'fa')
   );
   private activeKey = '';
   private loadPromise: Promise<PortalAuthConfigStatus> | null = null;
   private readonly statusState = signal<PortalAuthConfigStatus>('idle');

   readonly presentation = this.state.asReadonly();
   readonly status = this.statusState.asReadonly();

   load(portalName: string, lang: string): Promise<PortalAuthConfigStatus> {
      const key = `${portalName.toLowerCase()}:${lang.toLowerCase()}`;
      if (key !== this.activeKey) {
         this.activeKey = key;
         this.commit(this.fallback(portalName, lang));
         this.statusState.set('idle');
         this.loadPromise = null;
      }
      this.loadPromise ??= this.loadOnce(portalName, lang);
      return this.loadPromise;
   }

   private async loadOnce(
      portalName: string,
      lang: string
   ): Promise<PortalAuthConfigStatus> {
      this.statusState.set('loading');
      try {
         const response = await firstValueFrom(
            this.http.get<AuthConfigResponse | AuthConfigEnvelope>(
               metabaseApiUrl(
                  `${encodeURIComponent(lang)}/${encodeURIComponent(portalName)}/auth-config`
               ),
               {
                  context: new HttpContext()
                     .set(SKIP_ERROR_TOAST, true)
                     .set(SKIP_GLOBAL_LOADING, true)
               }
            )
         );
         const config = ('data' in response ? response.data : response) as
            AuthConfigResponse | undefined;
         if (!config) {
            this.statusState.set('unavailable');
            return 'unavailable';
         }
         const fallback = this.fallback(portalName, lang);
         this.commit({
            ...fallback,
            ...config,
            displayName: config.displayName?.trim() || fallback.displayName
         });
         this.statusState.set('ready');
         return 'ready';
      } catch (error) {
         const status = this.isPortalNotFound(error)
            ? 'not_found'
            : 'unavailable';
         this.statusState.set(status);
         // Keep the conservative local fallback so an unavailable config API
         // never makes a protected portal public.
         return status;
      }
   }

   private isPortalNotFound(error: unknown): boolean {
      if (!(error instanceof HttpErrorResponse) || error.status !== 404)
         return false;
      if (!error.error || typeof error.error !== 'object') return true;
      const code = (error.error as Record<string, unknown>)['code'];
      return code === undefined || code === 'portal_not_found';
   }

   private fallback(
      portalName: string,
      locale: string
   ): PortalAuthPresentation {
      const metabank = portalName.trim().toLowerCase() === 'metabank';
      return {
         locale,
         displayName: locale.toLowerCase() === 'en' ? 'Bon3' : 'بن سه',
         authenticationRequired: true,
         introEnabled: metabank,
         loginEnabled: true,
         registrationEnabled: metabank,
         otpEnabled: true,
         passwordResetEnabled: metabank,
         widget: null
      };
   }

   private commit(presentation: PortalAuthPresentation): void {
      this.state.set(presentation);
      this.title.setTitle(presentation.displayName);
   }
}
