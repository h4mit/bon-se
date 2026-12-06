import type { CookieChangeEvent } from '../types/portal-session-triggers.service.types';
import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IntentBus } from '@metabase-workspace/meta/core';
import { WIDGET_HOST_INTENTS } from '@metabase-workspace/meta/widget-contracts';
import { exhaustMap, filter, fromEvent } from 'rxjs';
import { PortalAuthService } from './portal-auth.service';
import { readSessionMarker } from '../utils/portal-viewer';

const SESSION_COOKIES = new Set(['mb_csrf', 'mb_viewer']);

/**
 * Moments the signed-in session may have changed: the BFF reissued the token
 * with another KYC level (session cookies change, e.g. after a KYC request
 * through the proxy), a widget reports it, or the user returns to the tab.
 * A changed viewer then refreshes menus, services and pages. Created by the
 * shell, so the main bundle does not load it.
 */
@Injectable({ providedIn: 'root' })
export class PortalSessionTriggers {
   private readonly auth = inject(PortalAuthService);

   constructor() {
      // A widget that signs in or completes KYC can apply it right away.
      const unregister = inject(IntentBus).register({
         action: WIDGET_HOST_INTENTS.sessionChanged,
         description: 'intent.session_changed.description',
         handle: async () => ({ signedIn: await this.auth.refreshSession() })
      });
      inject(DestroyRef).onDestroy(unregister);

      // Session cookies changed (Cookie Store API; elsewhere the next
      // navigation notices them through syncSession).
      const cookieStore = (globalThis as { cookieStore?: EventTarget })
         .cookieStore;
      if (cookieStore) {
         fromEvent<CookieChangeEvent>(cookieStore, 'change')
            .pipe(
               filter(event =>
                  [...(event.changed ?? []), ...(event.deleted ?? [])].some(
                     cookie => SESSION_COOKIES.has(cookie.name)
                  )
               ),
               exhaustMap(() => this.auth.syncSession()),
               takeUntilDestroyed()
            )
            .subscribe();
      }
      // KYC often completes in another app or tab (camera, bank app): reload
      // when a signed-in portal becomes visible again, one request at a time.
      const document = inject(DOCUMENT);
      fromEvent(document, 'visibilitychange')
         .pipe(
            filter(
               () =>
                  document.visibilityState === 'visible' &&
                  readSessionMarker() !== null
            ),
            exhaustMap(() => this.auth.refreshSession()),
            takeUntilDestroyed()
         )
         .subscribe();
   }
}
