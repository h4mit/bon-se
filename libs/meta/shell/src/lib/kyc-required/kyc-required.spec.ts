import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import {
   LocalizationService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';
import { KycRequired } from './kyc-required';

describe('KycRequired', () => {
   let fixture: ComponentFixture<KycRequired>;
   const router = { navigateByUrl: jest.fn() };
   const runtime = {
      config: jest.fn(() => ({ locale: 'fa' })),
      portalRoute: jest.fn((path: string) => `/demo/fa/${path}`)
   };
   const auth = {
      profile: jest.fn(() => ({ kyc_level: 'registered' }))
   };
   const messages: Record<string, string> = {
      'kyc.required.title': 'تکمیل احراز هویت',
      'kyc.required.description':
         'این خدمت تا تکمیل احراز هویت برای شما فعال نیست.',
      'kyc.required.current-stage': 'مرحله فعلی شما',
      'kyc.required.stage.registered':
         'ثبت‌نام انجام شده؛ در انتظار تکمیل احراز هویت',
      'kyc.required.back': 'بازگشت به داشبورد',
      'kyc.forbidden.title': 'دسترسی محدود است',
      'kyc.forbidden.description':
         'این قابلیت برای سطح فعلی احراز هویت شما در دسترس نیست.'
   };
   const i18n = { t: jest.fn((key: string) => messages[key] ?? key) };

   async function create(data: Record<string, unknown> = {}) {
      TestBed.resetTestingModule();
      await TestBed.configureTestingModule({
         imports: [KycRequired],
         providers: [
            { provide: ActivatedRoute, useValue: { snapshot: { data } } },
            { provide: Router, useValue: router },
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: PortalAuthService, useValue: auth },
            { provide: LocalizationService, useValue: i18n }
         ]
      }).compileComponents();

      jest.clearAllMocks();
      fixture = TestBed.createComponent(KycRequired);
      fixture.detectChanges();
   }

   beforeEach(() => create());

   it('explains a forbidden KYC level without asking the user to verify again', async () => {
      await create({ kycAccess: 'level-forbidden' });

      const el = fixture.nativeElement as HTMLElement;
      const title = el.querySelector('h1')?.textContent ?? '';
      const description =
         el.querySelector('.kyc-required__description')?.textContent ?? '';
      expect(title).toContain('دسترسی محدود است');
      expect(description).toContain(
         'این قابلیت برای سطح فعلی احراز هویت شما در دسترس نیست.'
      );
      expect(title + description).not.toContain('تکمیل احراز هویت');
   });

   it('shows the current KYC stage and service availability message', () => {
      expect(fixture.nativeElement.textContent).toContain(
         'ثبت‌نام انجام شده؛ در انتظار تکمیل احراز هویت'
      );
      expect(fixture.nativeElement.textContent).toContain(
         'این خدمت تا تکمیل احراز هویت برای شما فعال نیست.'
      );
   });

   it('returns to the portal dashboard', () => {
      const button = fixture.nativeElement.querySelector(
         'button'
      ) as HTMLButtonElement;

      button.click();

      expect(router.navigateByUrl).toHaveBeenCalledWith('/demo/fa/dashboard');
   });
});
