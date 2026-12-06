import type {
   ApiEnvelope,
   PageHandoff,
   RenderedBon3Page
} from '../types/bon3-page.service.types';
import type { PortalPageAccessError } from '@bon3/control-contracts';

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
   catchError,
   filter,
   map,
   Observable,
   of,
   retry,
   startWith,
   Subject,
   switchMap,
   tap,
   throwError,
   timeout,
   timer
} from 'rxjs';
import { CONTROL_CLIENT_RUNTIME } from '../tokens/control-client-runtime.token';
import { bon3ApiUrl } from '@bon3/core';

/**
 * Token the Control Portal adds to a draft preview URL (`previewToken`). It
 * authorizes only that page's draft on the server; reading it here merely
 * forwards it with the rendered-page request.
 */
export function pagePreviewToken(url?: string): string | null {
   const search =
      url !== undefined
         ? url.includes('?')
            ? url.slice(url.indexOf('?')).split('#', 1)[0]
            : ''
         : typeof window !== 'undefined'
           ? window.location.search
           : '';
   const token = new URLSearchParams(search).get('previewToken');
   return token && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
      ? token
      : null;
}

export class Bon3PageAccessError extends Error {
   constructor(readonly code: PortalPageAccessError) {
      super(code);
   }
}

@Injectable({ providedIn: 'root' })
export class Bon3PageService {
   private readonly http = inject(HttpClient);
   private readonly runtime = inject(CONTROL_CLIENT_RUNTIME);
   private readonly refreshRequests = new Subject<string | null>();
   /**
    * The page the access guard just fetched, handed once to the page layout
    * of the same navigation so it does not load the page a second time.
    */
   private handoff: PageHandoff | null = null;

   refresh(pageName?: string): void {
      this.handoff = null;
      this.refreshRequests.next(pageName ?? null);
   }

   rendered(
      pageName: string,
      preview?: boolean
   ): Observable<RenderedBon3Page | null> {
      const { tenantId, locale } = this.runtime.config();
      let path = bon3ApiUrl(
         `${locale}/${tenantId}/pages/${encodeURIComponent(pageName)}/rendered`
      );
      if (preview) {
         const query = new URLSearchParams({ preview: 'true' });
         const token = pagePreviewToken();
         if (token) query.set('previewToken', token);
         path += `?${query}`;
      }
      // Per-viewer: the BFF filters pages by the signed-in user and KYC level.
      const key = `${path}:${this.runtime.channel()}:${this.runtime.viewer?.() ?? ''}`;
      return this.refreshRequests.pipe(
         startWith(pageName),
         filter(target => target === null || target === pageName),
         switchMap((_, index) => {
            const handedOff = index === 0 ? this.takeHandoff(key) : undefined;
            return handedOff ? of(handedOff) : this.fetch(path, key);
         })
      );
   }

   private takeHandoff(key: string): RenderedBon3Page | undefined {
      const handoff = this.handoff;
      this.handoff = null;
      return handoff?.key === key && handoff.expiresAt > Date.now()
         ? handoff.page
         : undefined;
   }

   private fetch(
      path: string,
      key: string
   ): Observable<RenderedBon3Page | null> {
      return this.http
         .get<RenderedBon3Page | ApiEnvelope<RenderedBon3Page>>(path, {
            withCredentials: true,
            headers: {
               'x-bon3-channel': this.runtime.channel()
            }
         })
         .pipe(
            timeout({ first: 10000 }),
            retry({
               count: 1,
               delay: error =>
                  pageAccessErrorCode(error) || isUnauthorized(error)
                     ? throwError(() => error)
                     : timer(250)
            }),
            map(
               res =>
                  (res as ApiEnvelope<RenderedBon3Page>).data ??
                  (res as RenderedBon3Page)
            ),
            map(page => (page?.schema ? page : null)),
            tap(page => {
               this.handoff = page
                  ? { key, page, expiresAt: Date.now() + PAGE_HANDOFF_MS }
                  : null;
            }),
            catchError(error => {
               const code = pageAccessErrorCode(error);
               if (code) {
                  return throwError(() => new Bon3PageAccessError(code));
               }
               return isUnauthorized(error)
                  ? throwError(() => error)
                  : of(null);
            })
         );
   }
}

/** Long enough for the guard -> page layout hand-over, short enough to stay fresh. */
const PAGE_HANDOFF_MS = 3000;

const PAGE_ACCESS_ERRORS: readonly PortalPageAccessError[] = [
   'kyc_required',
   'kyc_level_forbidden',
   'page_forbidden'
];

function pageAccessErrorCode(error: unknown): PortalPageAccessError | null {
   if (!(error instanceof HttpErrorResponse) || error.status !== 403) {
      return null;
   }
   const code =
      typeof error.error === 'object' &&
      error.error !== null &&
      typeof (error.error as { code?: unknown }).code === 'string'
         ? (error.error as { code: string }).code
         : null;
   return PAGE_ACCESS_ERRORS.find(item => item === code) ?? null;
}

function isUnauthorized(error: unknown): boolean {
   return error instanceof HttpErrorResponse && error.status === 401;
}
