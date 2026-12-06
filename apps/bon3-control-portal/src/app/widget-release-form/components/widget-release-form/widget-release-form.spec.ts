import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import {
   AdminControlService,
   AdminServicesService
} from '@bon3/control-client';
import { LocalizationService, RuntimeConfigService } from '@bon3/core';
import { of } from 'rxjs';
import { WidgetReleaseForm } from './widget-release-form';

describe('WidgetReleaseForm service selection', () => {
   const upsertWidgetRelease = vi.fn(() => of({ ok: true }));

   beforeEach(async () => {
      upsertWidgetRelease.mockClear();
      await TestBed.configureTestingModule({
         imports: [WidgetReleaseForm],
         providers: [
            provideRouter([]),
            { provide: AdminControlService, useValue: { upsertWidgetRelease } },
            {
               provide: AdminServicesService,
               useValue: {
                  list: () =>
                     of([
                        {
                           key: 'services',
                           labelFa: 'متامور',
                           labelEn: 'services',
                           status: 'active'
                        },
                        {
                           key: 'keycloak',
                           labelFa: '',
                           labelEn: 'Keycloak',
                           status: 'paused'
                        }
                     ])
               }
            },
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            },
            {
               provide: RuntimeConfigService,
               useValue: { config: () => ({ locale: 'fa' }) }
            }
         ]
      }).compileComponents();
      vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
   });

   it('offers the registered services', async () => {
      const fixture = TestBed.createComponent(WidgetReleaseForm);
      await fixture.whenStable();
      const form = fixture.componentInstance;

      expect(form.serviceOptions()).toEqual([
         { value: 'services', label: 'متامور', hint: 'services' },
         {
            value: 'keycloak',
            label: 'Keycloak',
            hint: 'keycloak · control.services.status_paused'
         }
      ]);
   });

   it('saves the selected services as a list', async () => {
      const form = TestBed.createComponent(WidgetReleaseForm).componentInstance;
      form.form.patchValue({
         metadataUrl: '/api/assets/meta.json',
         buildUrl: '/api/assets/en.js',
         buildUrlFa: '/api/assets/fa.js',
         serviceKeys: ['services', 'keycloak']
      });

      await form.submit();

      expect(upsertWidgetRelease).toHaveBeenCalledWith(
         expect.objectContaining({ serviceKeys: ['services', 'keycloak'] })
      );
   });
});
