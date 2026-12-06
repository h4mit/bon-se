import { TestBed } from '@angular/core/testing';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { describe, expect, it, vi } from 'vitest';
import { PageUnavailable } from './page-unavailable';

describe('PageUnavailable', () => {
   function create(loading = false) {
      TestBed.configureTestingModule({
         imports: [PageUnavailable],
         providers: [
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      });
      const fixture = TestBed.createComponent(PageUnavailable);
      fixture.componentRef.setInput('loading', loading);
      fixture.detectChanges();
      const element = fixture.nativeElement as HTMLElement;
      return { fixture, element };
   }

   it('explains the state and asks to retry', () => {
      const { fixture, element } = create();
      const retry = vi.fn();
      fixture.componentInstance.retry.subscribe(retry);

      expect(element.querySelector('h1')?.textContent).toContain(
         'layout.page.unavailable.title'
      );
      element.querySelector('button')?.click();

      expect(retry).toHaveBeenCalledTimes(1);
   });

   it('disables the action while a retry is loading', () => {
      const { element } = create(true);

      expect(element.querySelector('button')?.disabled).toBe(true);
   });
});
