import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { GlobalLoadingService } from '@metabase-workspace/meta/core';
import { GlobalProgressBar } from './global-progress-bar';

@Component({
   templateUrl: './global-progress-bar.spec.html',
   changeDetection: ChangeDetectionStrategy.OnPush
})
class EmptyPage {}

describe('GlobalProgressBar', () => {
   const visible = signal(false);
   const progress = signal<number | null>(null);
   const loading = {
      begin: jest.fn(() => 'navigation-task'),
      end: jest.fn(),
      isVisible: visible.asReadonly(),
      activeProgress: progress.asReadonly()
   };

   beforeEach(() => {
      loading.begin.mockClear();
      loading.end.mockClear();
      visible.set(false);
      progress.set(null);
      TestBed.configureTestingModule({
         imports: [GlobalProgressBar],
         providers: [
            provideRouter([{ path: 'next', component: EmptyPage }]),
            { provide: GlobalLoadingService, useValue: loading }
         ]
      });
   });

   it('tracks a navigation as one loading task', async () => {
      TestBed.createComponent(GlobalProgressBar);
      await TestBed.inject(Router).navigateByUrl('/next');

      expect(loading.begin).toHaveBeenCalledTimes(1);
      expect(loading.end).toHaveBeenCalledWith('navigation-task');
   });

   it('renders an accessible progress bar while loading is visible', async () => {
      const fixture = TestBed.createComponent(GlobalProgressBar);
      visible.set(true);
      progress.set(60);
      await fixture.whenStable();

      const bar: HTMLElement = fixture.nativeElement.querySelector(
         '[role="progressbar"]'
      );
      expect(bar.getAttribute('aria-valuenow')).toBe('60');
   });
});
