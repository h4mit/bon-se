import type {
   PortalRouteContextStatus,
   PortalRouteAccessError,
   PortalContextEnvelope
} from '../types/portal-route-context.service.types';
import {
   HttpClient,
   HttpContext,
   HttpErrorResponse
} from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import type { PortalRouteContext } from '@metabase-workspace/control/contracts';
import { firstValueFrom } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../../error/interceptors/error.interceptor';
import { SKIP_GLOBAL_LOADING } from '../../loading/interceptors/loading.interceptor';
import { metabaseApiUrl } from '../../api/utils/metabase-api-url';

@Injectable({ providedIn: 'root' })
export class PortalRouteContextService {
   private readonly http = inject(HttpClient);
   private activeKey = '';
   private loadPromise: Promise<PortalRouteContextStatus> | null = null;
   private readonly contextState = signal<PortalRouteContext | null>(null);
   private readonly statusState = signal<PortalRouteContextStatus>('idle');
   private readonly accessErrorState = signal<PortalRouteAccessError | null>(
      null
   );

   readonly context = this.contextState.asReadonly();
   readonly status = this.statusState.asReadonly();
   readonly accessError = this.accessErrorState.asReadonly();

   setLocalAccessDenied(error: PortalRouteAccessError): void {
      this.accessErrorState.set(error);
   }

   clearLocalAccessDenied(): void {
      this.accessErrorState.set(null);
   }

   load(portalName: string, lang: string): Promise<PortalRouteContextStatus> {
      const key = `${portalName.toLowerCase()}:${lang.toLowerCase()}`;
      if (key !== this.activeKey) {
         this.activeKey = key;
         this.contextState.set(null);
         this.statusState.set('idle');
         this.accessErrorState.set(null);
         this.loadPromise = null;
      }
      this.loadPromise ??= this.loadOnce(portalName, lang);
      return this.loadPromise;
   }

   reload(portalName: string, lang: string): Promise<PortalRouteContextStatus> {
      this.loadPromise = null;
      return this.load(portalName, lang);
   }

   private async loadOnce(
      portalName: string,
      lang: string
   ): Promise<PortalRouteContextStatus> {
      try {
         const response = await firstValueFrom(
            this.http.get<PortalRouteContext | PortalContextEnvelope>(
               metabaseApiUrl(
                  `${encodeURIComponent(lang)}/${encodeURIComponent(portalName)}/context`
               ),
               {
                  context: new HttpContext()
                     .set(SKIP_ERROR_TOAST, true)
                     .set(SKIP_GLOBAL_LOADING, true)
               }
            )
         );
         const context: PortalRouteContext | undefined = this.isEnvelope(
            response
         )
            ? response.data
            : response;
         if (!context) return this.commitFailure('unavailable');
         this.contextState.set(context);
         this.statusState.set('ready');
         return 'ready';
      } catch (error) {
         if (this.isForbidden(error)) {
            return this.commitFailure('forbidden', this.toAccessError(error));
         }
         return this.commitFailure(
            this.isPortalNotFound(error) ? 'not_found' : 'unavailable'
         );
      }
   }

   private commitFailure(
      status: Exclude<PortalRouteContextStatus, 'idle' | 'ready'>,
      accessError?: PortalRouteAccessError
   ): PortalRouteContextStatus {
      this.contextState.set(null);
      this.statusState.set(status);
      this.accessErrorState.set(accessError ?? null);
      return status;
   }

   private isEnvelope(
      value: PortalRouteContext | PortalContextEnvelope
   ): value is PortalContextEnvelope {
      return 'data' in value;
   }

   private isPortalNotFound(error: unknown): boolean {
      if (!(error instanceof HttpErrorResponse) || error.status !== 404)
         return false;
      if (!error.error || typeof error.error !== 'object') return true;
      const code = (error.error as Record<string, unknown>)['code'];
      return code === undefined || code === 'portal_not_found';
   }

   private isForbidden(error: unknown): error is HttpErrorResponse {
      return error instanceof HttpErrorResponse && error.status === 403;
   }

   private toAccessError(error: HttpErrorResponse): PortalRouteAccessError {
      const value =
         error.error && typeof error.error === 'object'
            ? (error.error as Record<string, unknown>)
            : {};
      const code =
         typeof value['code'] === 'string' ? value['code'] : undefined;
      const message = value['message'];
      return {
         status: error.status,
         ...(code ? { code } : {}),
         ...(isLocalizedMessage(message) ? { message } : {})
      };
   }
}

function isLocalizedMessage(
   value: unknown
): value is { fa: string; en: string } {
   if (!value || typeof value !== 'object') return false;
   const candidate = value as Record<string, unknown>;
   return (
      typeof candidate['fa'] === 'string' && typeof candidate['en'] === 'string'
   );
}
