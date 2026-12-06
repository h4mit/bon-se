import { TestBed } from '@angular/core/testing';
import { LocalizationService } from '@metabase-workspace/meta/core';
import { describe, expect, it } from 'vitest';
import { WidgetForbidden } from './widget-forbidden';

describe('WidgetForbidden', () => {
   it('renders the localized no-access message', async () => {
      TestBed.configureTestingModule({
         imports: [WidgetForbidden],
         providers: [
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            }
         ]
      });
      const fixture = TestBed.createComponent(WidgetForbidden);
      await fixture.whenStable();

      const note = fixture.nativeElement.querySelector(
         '[role="note"]'
      ) as HTMLElement | null;
      expect(note?.textContent).toContain('layout.widget.forbidden');
   });
});
