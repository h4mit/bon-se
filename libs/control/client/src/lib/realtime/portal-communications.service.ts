import { SKIP_SUCCESS_TOAST } from '@metabase-workspace/meta/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, retry, timer, timeout } from 'rxjs';
import type {
   PortalEvent,
   PortalEventPage,
   SendPortalMessage
} from '@metabase-workspace/control/contracts';
import { CONTROL_CLIENT_RUNTIME } from '../tokens/control-client-runtime.token';
import { readPortalEvents } from './portal-sse';

@Injectable({ providedIn: 'root' })
export class PortalCommunicationsClient {
   private readonly http = inject(HttpClient);
   private readonly runtime = inject(CONTROL_CLIENT_RUNTIME);
   notifications(after = 0): Observable<PortalEventPage> {
      return this.http
         .get<PortalEventPage>(`${this.base()}/notifications`, {
            params: { after }
         })
         .pipe(timeout(10000));
   }
   read(id: string): Observable<PortalEvent> {
      return this.http
         .patch<PortalEvent>(
            `${this.base()}/notifications/${encodeURIComponent(id)}/read`,
            {},
            { context: new HttpContext().set(SKIP_SUCCESS_TOAST, true) }
         )
         .pipe(timeout(10000));
   }
   messages(conversationId: string, after = 0): Observable<PortalEventPage> {
      return this.http
         .get<PortalEventPage>(
            `${this.base()}/conversations/${encodeURIComponent(conversationId)}/messages`,
            { params: { after } }
         )
         .pipe(timeout(10000));
   }
   send(
      conversationId: string,
      input: SendPortalMessage
   ): Observable<PortalEvent> {
      return this.http
         .post<PortalEvent>(
            `${this.base()}/conversations/${encodeURIComponent(conversationId)}/messages`,
            input,
            { context: new HttpContext().set(SKIP_SUCCESS_TOAST, true) }
         )
         .pipe(timeout(10000));
   }
   /** A subscription owns one connection; the Shell subscribes once for all mounted widgets. */
   events(): Observable<PortalEvent> {
      let cursor = 0;
      const base = this.base();
      const channel = this.runtime.channel();
      return new Observable<PortalEvent>(subscriber => {
         const abort = new AbortController();
         let idle: ReturnType<typeof setTimeout>;
         const resetIdle = (): void => {
            clearTimeout(idle);
            idle = setTimeout(() => abort.abort(), 45000);
         };
         resetIdle();
         void readPortalEvents(
            `${base}/stream?after=${cursor}`,
            { 'X-Metabase-Channel': channel, 'X-Metabase-Client': 'web' },
            abort.signal,
            event => {
               resetIdle();
               if (event.cursor > cursor) {
                  cursor = event.cursor;
                  subscriber.next(event);
               }
            },
            resetIdle
         ).then(
            () => subscriber.error(new Error('realtime_reconnect')),
            error => subscriber.error(error)
         );
         return () => {
            clearTimeout(idle);
            abort.abort();
         };
      }).pipe(
         retry({
            resetOnSuccess: true,
            delay: (error: unknown, count) =>
               timer(
                  (error instanceof Error &&
                  error.message === 'realtime_reconnect'
                     ? 250
                     : Math.min(1000 * 2 ** Math.min(count - 1, 5), 30000)) +
                     Math.floor(Math.random() * 500)
               )
         })
      );
   }
   private base(): string {
      const { tenantId, locale } = this.runtime.config();
      return `/api/portal/${encodeURIComponent(tenantId)}/${encodeURIComponent(locale)}/communications`;
   }
}
