import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CONTROL_CLIENT_RUNTIME } from '../tokens/control-client-runtime.token';
import {
   MetabasePageAccessError,
   MetabasePageService
} from './metabase-page.service';

describe('MetabasePageService guard to layout hand-over', () => {
   const cardsUrl = '/api/fa/metabank/pages/cards/rendered';
   const page = (title: string) => ({
      pageName: 'cards',
      schema: { title, sections: [] }
   });
   let http: HttpTestingController;
   let pages: MetabasePageService;
   let viewer = 'user:1';

   beforeEach(() => {
      viewer = 'user:1';
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(),
            provideHttpClientTesting(),
            {
               provide: CONTROL_CLIENT_RUNTIME,
               useValue: {
                  config: () => ({ tenantId: 'metabank', locale: 'fa' }),
                  channel: () => 'web',
                  portalRoute: (path: string) => `/metabank/fa/${path}`,
                  viewer: () => viewer
               }
            }
         ]
      });
      http = TestBed.inject(HttpTestingController);
      pages = TestBed.inject(MetabasePageService);
   });

   afterEach(() => {
      vi.useRealTimers();
      http.verify();
   });

   async function guardFetch(title: string) {
      const guard = firstValueFrom(pages.rendered('cards'));
      http.expectOne(cardsUrl).flush({ data: page(title) });
      return guard;
   }

   it('hands the page the guard fetched to the layout without a second request', async () => {
      expect((await guardFetch('first'))?.schema).toEqual({
         title: 'first',
         sections: []
      });

      const layout = await firstValueFrom(pages.rendered('cards'));
      http.expectNone(cardsUrl);
      expect(layout?.schema).toEqual({ title: 'first', sections: [] });
   });

   it('hands a page over only once', async () => {
      await guardFetch('first');
      await firstValueFrom(pages.rendered('cards'));

      const again = firstValueFrom(pages.rendered('cards'));
      http.expectOne(cardsUrl).flush({ data: page('second') });
      expect((await again)?.schema).toEqual({ title: 'second', sections: [] });
   });

   it('never hands a page to another viewer', async () => {
      await guardFetch('anonymous');
      viewer = 'user:2';

      const layout = firstValueFrom(pages.rendered('cards'));
      http.expectOne(cardsUrl).flush({ data: page('user-2') });
      expect((await layout)?.schema).toEqual({ title: 'user-2', sections: [] });
   });

   it('drops the hand-over on refresh', async () => {
      await guardFetch('first');
      pages.refresh();
      const refreshed = firstValueFrom(pages.rendered('cards'));
      http.expectOne(cardsUrl).flush({ data: page('refreshed') });
      expect((await refreshed)?.schema).toEqual({
         title: 'refreshed',
         sections: []
      });
   });

   it('drops the hand-over after it expires', async () => {
      vi.useFakeTimers();
      await guardFetch('stale');
      vi.advanceTimersByTime(3001);
      const late = firstValueFrom(pages.rendered('cards'));
      http.expectOne(cardsUrl).flush({ data: page('fresh') });
      expect((await late)?.schema).toEqual({ title: 'fresh', sections: [] });
   });

   it('reloads on refresh after a handed-over first value', async () => {
      await guardFetch('first');
      const values: (string | undefined)[] = [];
      const subscription = pages
         .rendered('cards')
         .subscribe(value =>
            values.push((value?.schema as { title?: string }).title)
         );
      pages.refresh('cards');
      http.expectOne(cardsUrl).flush({ data: page('reloaded') });
      subscription.unsubscribe();
      expect(values).toEqual(['first', 'reloaded']);
   });

   it('does not hand over an access error', async () => {
      const guard = firstValueFrom(pages.rendered('cards'));
      http
         .expectOne(cardsUrl)
         .flush(
            { code: 'kyc_required' },
            { status: 403, statusText: 'Forbidden' }
         );
      await expect(guard).rejects.toBeInstanceOf(MetabasePageAccessError);

      const layout = firstValueFrom(pages.rendered('cards'));
      http.expectOne(cardsUrl).flush({ data: page('after-kyc') });
      expect((await layout)?.schema).toEqual({
         title: 'after-kyc',
         sections: []
      });
   });

   it('preserves an expired session without retrying it as a missing page', async () => {
      const guard = firstValueFrom(pages.rendered('cards'));
      http
         .expectOne(cardsUrl)
         .flush(
            { code: 'missing_session' },
            { status: 401, statusText: 'Unauthorized' }
         );

      await expect(guard).rejects.toMatchObject({ status: 401 });
      http.expectNone(cardsUrl);
   });
});
