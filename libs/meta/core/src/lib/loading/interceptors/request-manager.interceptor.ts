import type { QueuedJob } from '../types/request-manager.interceptor.types';
import {
   HttpContextToken,
   HttpEvent,
   HttpHandlerFn,
   HttpInterceptorFn,
   HttpRequest
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { defer, Observable } from 'rxjs';
import { finalize, share } from 'rxjs/operators';

/** Opt a request out of dedupe and queueing (uploads, long polling, ...). */
export const SKIP_REQUEST_MANAGER = new HttpContextToken<boolean>(() => false);

const MAX_CONCURRENT_REQUESTS = 6;

/**
 * Limits concurrent requests and runs the newest queued request first, so the
 * page the user just navigated to is never stuck behind the previous one.
 * Unsubscribing (component destroyed, switchMap, navigation) drops queued
 * jobs and aborts running ones.
 */
@Injectable({ providedIn: 'root' })
export class HttpRequestScheduler {
   private active = 0;
   private readonly queue: QueuedJob[] = [];
   private readonly inflight = new Map<
      string,
      Observable<HttpEvent<unknown>>
   >();

   schedule<T>(source: Observable<T>): Observable<T> {
      return new Observable<T>(subscriber => {
         let running = false;
         let released = false;
         let inner: { unsubscribe(): void } | null = null;

         const release = () => {
            if (running && !released) {
               released = true;
               this.active--;
               this.pump();
            }
         };

         const job: QueuedJob = {
            start: () => {
               running = true;
               this.active++;
               inner = source.subscribe({
                  next: value => subscriber.next(value),
                  error: error => {
                     release();
                     subscriber.error(error);
                  },
                  complete: () => {
                     release();
                     subscriber.complete();
                  }
               });
            }
         };

         this.queue.push(job);
         this.pump();

         return () => {
            const index = this.queue.indexOf(job);
            if (index >= 0) this.queue.splice(index, 1);
            inner?.unsubscribe();
            release();
         };
      });
   }

   /** Identical in-flight GETs share one network call. */
   shareGet(
      request: HttpRequest<unknown>,
      create: () => Observable<HttpEvent<unknown>>
   ): Observable<HttpEvent<unknown>> {
      if (request.responseType !== 'json') return create();

      const key = `${request.withCredentials}|${request.urlWithParams}`;
      const existing = this.inflight.get(key);
      if (existing) return existing;

      const shared = defer(create).pipe(
         finalize(() => this.inflight.delete(key)),
         share()
      );
      this.inflight.set(key, shared);
      return shared;
   }

   private pump(): void {
      while (this.active < MAX_CONCURRENT_REQUESTS && this.queue.length) {
         this.queue.pop()?.start();
      }
   }
}

/**
 * Must sit before the error/auth interceptors so identical in-flight GETs
 * share one network call and one error toast.
 */
export const requestManagerInterceptor: HttpInterceptorFn = (
   request: HttpRequest<unknown>,
   next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
   if (request.context.get(SKIP_REQUEST_MANAGER)) {
      return next(request);
   }

   const scheduler = inject(HttpRequestScheduler);
   if (request.method !== 'GET') {
      return scheduler.schedule(next(request));
   }

   return scheduler.shareGet(request, () => scheduler.schedule(next(request)));
};
