import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NavigationHistory } from '../services/navigation-history.service';
import {
   LocalizationService,
   PortalRouteContextService,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { Forbidden } from './forbidden';

describe('Forbidden', () => {
   let fixture: ComponentFixture<Forbidden>;
   const location = { back: vi.fn() };
   const history = { canGoBack: vi.fn(() => true) };
   const router = { navigateByUrl: vi.fn() };
   const runtime = {
      config: vi.fn(() => ({ locale: 'fa' })),
      portalRoute: vi.fn(() => '/metabank/fa/dashboard')
   };
   const routeContext = { accessError: vi.fn(() => null) };
   const i18n = { t: vi.fn(() => 'دسترسی غیرمجاز') };

   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [Forbidden],
         providers: [
            { provide: Location, useValue: location },
            { provide: Router, useValue: router },
            { provide: NavigationHistory, useValue: history },
            { provide: RuntimeConfigService, useValue: runtime },
            { provide: PortalRouteContextService, useValue: routeContext },
            { provide: LocalizationService, useValue: i18n }
         ]
      }).compileComponents();

      location.back.mockClear();
      router.navigateByUrl.mockClear();
      history.canGoBack.mockReturnValue(true);
      runtime.config.mockReturnValue({ locale: 'fa' });
      fixture = TestBed.createComponent(Forbidden);
      await fixture.whenStable();
   });

   it('renders a localized back button', () => {
      const button = fixture.nativeElement.querySelector(
         'button'
      ) as HTMLButtonElement;

      expect(button.textContent?.trim()).toBe('بازگشت');
   });

   it('returns to the previous page', () => {
      const button = fixture.nativeElement.querySelector(
         'button'
      ) as HTMLButtonElement;

      button.click();

      expect(location.back).toHaveBeenCalledOnce();
   });

   it('goes to the portal dashboard when opened without in-app history', () => {
      history.canGoBack.mockReturnValue(false);

      fixture.componentInstance.goBack();

      expect(location.back).not.toHaveBeenCalled();
      expect(router.navigateByUrl).toHaveBeenCalledWith(
         '/metabank/fa/dashboard',
         { replaceUrl: true }
      );
   });
});
