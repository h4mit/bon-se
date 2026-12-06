import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NavigationHistory } from '../services/navigation-history.service';
import { RuntimeConfigService } from '@metabase-workspace/meta/core';
import { NotFound } from './not-found';

describe('NotFound', () => {
   let component: NotFound;
   let fixture: ComponentFixture<NotFound>;
   const location = { back: vi.fn() };
   const history = { canGoBack: vi.fn(() => true) };
   const router = {
      url: '/not-found',
      parseUrl: vi.fn(() => ({ queryParams: {} })),
      navigateByUrl: vi.fn()
   };
   const runtime = { portalRoute: vi.fn(() => '/metabank/fa/dashboard') };

   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [NotFound],
         providers: [
            { provide: Location, useValue: location },
            { provide: Router, useValue: router },
            { provide: NavigationHistory, useValue: history },
            { provide: RuntimeConfigService, useValue: runtime }
         ]
      }).compileComponents();

      location.back.mockClear();
      router.navigateByUrl.mockClear();
      router.parseUrl.mockReturnValue({ queryParams: {} });
      history.canGoBack.mockReturnValue(true);
      fixture = TestBed.createComponent(NotFound);
      component = fixture.componentInstance;
      await fixture.whenStable();
   });

   it('should create', () => {
      expect(component).toBeTruthy();
   });

   it('explains that the requested portal does not exist', () => {
      const content = fixture.nativeElement.textContent as string;
      expect(content).toContain('پورتال پیدا نشد');
      expect(content).toContain('The requested portal could not be found.');
   });

   it('returns to the previous page when the app has history', () => {
      const button = fixture.nativeElement.querySelector(
         'button'
      ) as HTMLButtonElement;

      button.click();

      expect(location.back).toHaveBeenCalledOnce();
      expect(router.navigateByUrl).not.toHaveBeenCalled();
   });

   it('goes to the portal dashboard when opened without in-app history', () => {
      history.canGoBack.mockReturnValue(false);

      component.goBack();

      expect(location.back).not.toHaveBeenCalled();
      expect(router.navigateByUrl).toHaveBeenCalledWith(
         '/metabank/fa/dashboard',
         { replaceUrl: true }
      );
   });

   it('restarts from the default portal when the portal is unknown', () => {
      history.canGoBack.mockReturnValue(false);
      router.parseUrl.mockReturnValue({ queryParams: { portal: 'nope' } });

      component.goBack();

      expect(router.navigateByUrl).toHaveBeenCalledWith('/', {
         replaceUrl: true
      });
   });
});
