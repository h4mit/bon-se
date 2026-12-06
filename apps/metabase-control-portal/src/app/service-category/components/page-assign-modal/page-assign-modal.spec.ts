import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { PageAssignModalComponent } from './page-assign-modal';

describe('PageAssignModalComponent', () => {
   let fixture: ComponentFixture<PageAssignModalComponent>;
   let component: PageAssignModalComponent;

   beforeEach(async () => {
      await TestBed.configureTestingModule({
         imports: [PageAssignModalComponent],
         providers: [
            {
               provide: LocalizationService,
               useValue: { t: (k: string) => k }
            }
         ]
      }).compileComponents();

      fixture = TestBed.createComponent(PageAssignModalComponent);
      component = fixture.componentInstance;
   });

   it('creates component', () => {
      expect(component).toBeTruthy();
   });

   it('initializes selectedPaths from untracked preSelectedPaths on open', () => {
      fixture.componentRef.setInput('open', false);
      fixture.componentRef.setInput('availablePages', []);
      fixture.componentRef.setInput('preSelectedPaths', ['/home', '/profile']);
      fixture.detectChanges();

      expect(component.selectedPaths()).toEqual([]);

      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();

      expect(component.selectedPaths()).toEqual(['/home', '/profile']);
   });

   it('toggles page selection correctly', () => {
      fixture.componentRef.setInput('open', true);
      fixture.componentRef.setInput('availablePages', []);
      fixture.componentRef.setInput('preSelectedPaths', ['/home']);
      fixture.detectChanges();

      component.togglePageSelection('/about', true);
      expect(component.selectedPaths()).toEqual(['/home', '/about']);

      component.togglePageSelection('/home', false);
      expect(component.selectedPaths()).toEqual(['/about']);
   });
});
