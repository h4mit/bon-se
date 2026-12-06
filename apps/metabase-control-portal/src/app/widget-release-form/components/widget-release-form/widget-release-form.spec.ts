import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import {
   AdminControlService,
   AdminServicesService
} from '@metabase-workspace/control/client';
import {
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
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
                           key: 'metamore',
                           labelFa: 'متامور',
                           labelEn: 'Metamore',
                           status: 'active'
                        },
                        {
                           key: 'metapod',
                           labelFa: '',
                           labelEn: 'Metapod',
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
         { value: 'metamore', label: 'متامور', hint: 'metamore' },
         {
            value: 'metapod',
            label: 'Metapod',
            hint: 'metapod · control.services.status_paused'
         }
      ]);
   });

   it('saves the selected services as a list', async () => {
      const form = TestBed.createComponent(WidgetReleaseForm).componentInstance;
      form.form.patchValue({
         metadataUrl: '/api/assets/meta.json',
         buildUrl: '/api/assets/en.js',
         buildUrlFa: '/api/assets/fa.js',
         serviceKeys: ['metamore', 'metapod']
      });

      await form.submit();

      expect(upsertWidgetRelease).toHaveBeenCalledWith(
         expect.objectContaining({ serviceKeys: ['metamore', 'metapod'] })
      );
   });
});
