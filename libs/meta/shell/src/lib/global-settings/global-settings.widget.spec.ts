import { TestBed } from '@angular/core/testing';
import {
   AppSettingsService,
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { AdminControlService } from '@metabase-workspace/control/client';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { GlobalSettingsWidget } from './global-settings.widget';

const settingsMock = {
   settings: signal({
      theme: 'light',
      locale: 'fa',
      currencyBase: 'irr',
      fontScale: 'md',
      fontFamily: 'yekan-bakh'
   }),
   localeNeedsReload: signal(false),
   setTheme: jest.fn(),
   setLocale: jest.fn(),
   setCurrencyBase: jest.fn(),
   setFontFamily: jest.fn(),
   setFontScale: jest.fn()
} as unknown as AppSettingsService;
const i18nMock = { t: (key: string) => key } as unknown as LocalizationService;
const adminMock = {
   listWidgetVersions: jest.fn(() => of([])),
   setWidgetVersion: jest.fn(() => of({ ok: true })),
   listWidgetBindings: jest.fn(() => of([])),
   upsertWidgetBinding: jest.fn(() => of({ ok: true }))
} as unknown as AdminControlService;
const runtimeMock = {
   config: signal({
      tenantId: 'business',
      locale: 'fa',
      theme: 'light',
      settings: {
         currencyBase: 'irr',
         fontScale: 'md',
         fontFamily: 'yekan-bakh'
      },
      features: {}
   })
} as unknown as RuntimeConfigService;

describe('GlobalSettingsWidget', () => {
   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [GlobalSettingsWidget],
         providers: [
            { provide: AppSettingsService, useValue: settingsMock },
            { provide: LocalizationService, useValue: i18nMock },
            { provide: AdminControlService, useValue: adminMock },
            { provide: RuntimeConfigService, useValue: runtimeMock }
         ]
      }).compileComponents();
   });

   it('should create', () => {
      const fixture = TestBed.createComponent(GlobalSettingsWidget);
      fixture.detectChanges();
      expect(fixture.componentInstance).toBeTruthy();
   });

   it('should render base selectors', () => {
      const fixture = TestBed.createComponent(GlobalSettingsWidget);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('select').length).toBe(5);
   });
});
