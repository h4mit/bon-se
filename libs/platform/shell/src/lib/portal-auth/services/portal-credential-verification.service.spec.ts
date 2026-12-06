import { provideHttpClient, withXhr } from '@angular/common/http';
import {
   HttpTestingController,
   provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PortalCredentialVerificationService } from './portal-credential-verification.service';

describe('PortalCredentialVerificationService', () => {
   let service: PortalCredentialVerificationService;
   let http: HttpTestingController;

   beforeEach(() => {
      TestBed.configureTestingModule({
         providers: [provideHttpClient(withXhr()), provideHttpClientTesting()]
      });
      service = TestBed.inject(PortalCredentialVerificationService);
      http = TestBed.inject(HttpTestingController);
   });

   afterEach(() => http.verify());

   it('checks credentials without exposing a token or challenge', async () => {
      const promise = service.check('partner_child', 'StrongPass123!');
      const request = http.expectOne('/api/auth/portal/check-credentials');

      expect(request.request.body).toEqual({
         username: 'partner_child',
         password: 'StrongPass123!'
      });
      request.flush({ ok: true });

      await expect(promise).resolves.toBeUndefined();
   });

   it('maps a rejected credential check to the login credentials error', async () => {
      const promise = service.check('partner_child', 'wrong-pass');
      http
         .expectOne('/api/auth/portal/check-credentials')
         .flush(
            { code: 'keycloak_request_rejected' },
            { status: 400, statusText: 'Bad Request' }
         );

      await expect(promise).rejects.toMatchObject({
         code: 'auth.credentials_invalid'
      });
   });
});
