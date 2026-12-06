import {
   catchError,
   Observable,
   of,
   shareReplay,
   startWith,
   Subject,
   switchMap
} from 'rxjs';

/**
 * One shared, refreshable request per cache key (locale, portal, channel and
 * viewer). `refresh()` reloads it for every subscriber. A failed load emits
 * the fallback but is not kept: the next caller loads again instead of
 * receiving an empty result until something else refreshes it.
 */
export class KeyedRequestCache<T> {
   private key = '';
   private cache$?: Observable<T>;
   private readonly refreshes = new Subject<void>();

   refresh(): void {
      this.refreshes.next();
   }

   get(key: string, load: () => Observable<T>, fallback: T): Observable<T> {
      if (this.cache$ && this.key === key) return this.cache$;
      this.key = key;
      const cache$: Observable<T> = this.refreshes.pipe(
         startWith(undefined),
         switchMap(() =>
            load().pipe(
               catchError(() => {
                  if (this.cache$ === cache$) this.cache$ = undefined;
                  return of(fallback);
               })
            )
         ),
         shareReplay({ bufferSize: 1, refCount: false })
      );
      this.cache$ = cache$;
      return cache$;
   }
}
