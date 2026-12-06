import { TestBed } from '@angular/core/testing';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { describe, expect, it } from 'vitest';
import { WidgetUnavailable } from './widget-unavailable';

describe('WidgetUnavailable', () => {
   it('renders the localized failure message as an alert', async () => {
      TestBed.configureTestingModule({
         imports: [WidgetUnavailable],
         providers: [
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      });
      const fixture = TestBed.createComponent(WidgetUnavailable);
      await fixture.whenStable();

      const alert = fixture.nativeElement.querySelector(
         '[role="alert"]'
      ) as HTMLElement | null;
      expect(alert?.textContent).toContain('layout.widget.unavailable');
      expect(alert?.querySelector('img')?.getAttribute('src')).toBe(
         '/assets/roadwork.webp'
      );
   });
});
