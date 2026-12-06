import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { PortalAuthPresentationService } from './portal-auth-presentation.service';

describe('PortalAuthPresentationService', () => {
   const http = { get: jest.fn() };
   const title = { setTitle: jest.fn() };

   beforeEach(() => {
      jest.clearAllMocks();
      http.get.mockReturnValue(
         of({
            displayName: 'بانک آزمایشی'
         })
      );
      TestBed.configureTestingModule({
         providers: [
            PortalAuthPresentationService,
            { provide: HttpClient, useValue: http },
            { provide: Title, useValue: title }
         ]
      });
   });

   it('sets the document title from the portal display name', async () => {
      const service = TestBed.inject(PortalAuthPresentationService);

      await service.load('sample-portal', 'fa');

      expect(service.presentation().displayName).toBe('بانک آزمایشی');
      expect(title.setTitle).toHaveBeenLastCalledWith('بانک آزمایشی');
      expect(service.status()).toBe('ready');
   });

   it('distinguishes a missing portal from an unavailable backend', async () => {
      http.get.mockReturnValueOnce(
         throwError(
            () =>
               new HttpErrorResponse({
                  status: 404,
                  error: { code: 'portal_not_found' }
               })
         )
      );
      const service = TestBed.inject(PortalAuthPresentationService);

      await expect(service.load('missing', 'fa')).resolves.toBe('not_found');
      expect(service.status()).toBe('not_found');
   });

   it.each([
      ['fa', 'بن سه'],
      ['en', 'Bon3']
   ])('keeps the secure Bon3 fallback in %s', async (locale, brand) => {
      http.get.mockReturnValueOnce(
         throwError(() => new HttpErrorResponse({ status: 503 }))
      );
      const service = TestBed.inject(PortalAuthPresentationService);

      await expect(service.load('sample-portal', locale)).resolves.toBe(
         'unavailable'
      );
      expect(service.presentation().authenticationRequired).toBe(true);
      expect(service.presentation().introEnabled).toBe(false);
      expect(service.presentation().registrationEnabled).toBe(false);
      expect(service.presentation().passwordResetEnabled).toBe(false);
      expect(service.presentation().displayName).toBe(brand);
      expect(title.setTitle).toHaveBeenLastCalledWith(brand);
   });
});
