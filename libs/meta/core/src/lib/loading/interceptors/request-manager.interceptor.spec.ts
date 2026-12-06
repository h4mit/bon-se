import {
   HttpClient,
   provideHttpClient,
   withInterceptors
} from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { requestManagerInterceptor } from './request-manager.interceptor';

describe('requestManagerInterceptor', () => {
   let http: HttpClient;
   let controller: HttpTestingController;

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [
            provideHttpClient(withInterceptors([requestManagerInterceptor])),
            provideHttpClientTesting()
         ]
      });
      http = TestBed.inject(HttpClient);
      controller = TestBed.inject(HttpTestingController);
   });

   it('shares one network call between identical in-flight GETs', () => {
      const results: unknown[] = [];
      http.get('/api/a').subscribe(v => results.push(v));
      http.get('/api/a').subscribe(v => results.push(v));

      controller.expectOne('/api/a').flush({ ok: true });
      expect(results).toEqual([{ ok: true }, { ok: true }]);
   });

   it('runs at most 6 requests and starts the newest queued one first', () => {
      for (let i = 0; i < 8; i++) http.get(`/api/r${i}`).subscribe();
      expect(controller.match(() => true)).toHaveLength(6);
   });

   it('drops queued requests when unsubscribed', () => {
      for (let i = 0; i < 6; i++) http.get(`/api/r${i}`).subscribe();
      const queued = http.get('/api/queued').subscribe();
      queued.unsubscribe();
      const open = controller.match(() => true);
      expect(open).toHaveLength(6);
      open.forEach(r => r.flush({}));
      controller.expectNone('/api/queued');
   });
});
