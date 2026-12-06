import { TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter, UrlTree } from '@angular/router';
import { ServiceCategoryService } from '@metabase-workspace/control/client';
import {
   LocalizationService,
   ToastService
} from '@metabase-workspace/meta/core';
import { of } from 'rxjs';
import { serviceMenuAccessGuard } from './service-menu-access.guard';

const categoryMock = {
   listVisible: () =>
      of([
         {
            key: 'mobile',
            icon: '',
            label: 'Mobile',
            order: 1,
            services: [{ route: 'services/mobile-topup' }]
         }
      ])
} as unknown as ServiceCategoryService;

describe('serviceMenuAccessGuard', () => {
   const toast = { error: jest.fn() };

   beforeEach(() => {
      toast.error.mockReset();
      TestBed.configureTestingModule({
         providers: [
            provideRouter([]),
            { provide: ServiceCategoryService, useValue: categoryMock },
            { provide: ToastService, useValue: toast },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      });
   });

   function run(serviceKey: string) {
      return TestBed.runInInjectionContext(() =>
         serviceMenuAccessGuard(
            { paramMap: convertToParamMap({ serviceKey }) } as never,
            {} as never
         )
      );
   }

   it('allows a service listed in a visible category', async () => {
      await expect(run('mobile-topup')).resolves.toBe(true);
      expect(toast.error).not.toHaveBeenCalled();
   });

   it('redirects home and reports a service that is not listed', async () => {
      const result = await run('bill-payment');
      expect(result).toBeInstanceOf(UrlTree);
      expect(String(result)).toBe('/');
      expect(toast.error).toHaveBeenCalledWith('control.errors.access_denied');
   });
});
