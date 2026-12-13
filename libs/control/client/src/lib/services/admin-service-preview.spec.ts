import { provideHttpClient } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { AdminServicesService } from './admin-services.service';

describe('AdminServicesService.preview', () => {
   const data = { accounts: [{ title: 'Everyday', balance: 1200 }] };
   const reply = { status: 200, elapsedMs: 4, data };

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [provideHttpClient(), provideHttpClientTesting()]
      });
   });

   it.each([
      { mode: 'raw', response: { success: true, data: reply } },
      { mode: 'interceptor-unwrapped', response: reply }
   ])(
      'keeps timing, status and contents for a $mode response',
      async ({ response }) => {
         const api = TestBed.inject(AdminServicesService);
         const http = TestBed.inject(HttpTestingController);
         const result = firstValueFrom(api.preview('bon3-demo-accounts'));
         const request = http.expectOne(
            '/api/admin/services/bon3-demo-accounts/preview'
         );
         expect(request.request.method).toBe('GET');
         expect(request.request.withCredentials).toBe(true);
         request.flush(response);
         expect(await result).toEqual(reply);
         http.verify();
      }
   );
});
