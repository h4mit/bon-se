import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LocalizationService } from '@bon3/core';
import { ControlAuthService } from '../auth/services/control-auth.service';
import { WidgetDocs } from './widget-docs';
import { examples } from './widget-examples.data';

describe('WidgetDocs', () => {
   const hasPermission = vi.fn<(permission: string) => boolean>();
   beforeEach(() => {
      hasPermission.mockReturnValue(false);
      TestBed.configureTestingModule({
         imports: [WidgetDocs],
         providers: [
            provideRouter([]),
            {
               provide: LocalizationService,
               useValue: { t: (key: string) => key }
            },
            { provide: ControlAuthService, useValue: { hasPermission } }
         ]
      });
   });

   function openGuide() {
      const fixture = TestBed.createComponent(WidgetDocs);
      fixture.detectChanges();
      const root: HTMLElement = fixture.nativeElement;
      return { fixture, root };
   }

   it('opens the guide first and preserves access to the full OpenAPI specification', () => {
      const { root } = openGuide();
      expect(
         root.querySelector('nav [aria-current]')?.getAttribute('href')
      ).toContain('#guide');
      expect(root.querySelector('nav a[href$="#reference"]')).toBeTruthy();
      expect(root.querySelector('a[download]')?.getAttribute('href')).toBe(
         '/widget-api.json'
      );
      expect(root.querySelector('iframe')).toBeNull();
      expect(root.querySelector('a[href="/services/registry"]')).toBeNull();
   });

   it('shows only authorized workflow shortcuts', () => {
      hasPermission.mockImplementation(p => p === 'widgets.write');
      const { root } = openGuide();
      expect(root.querySelector('a[href="/services/releases"]')).toBeTruthy();
      expect(root.querySelector('a[href="/services/registry"]')).toBeNull();
   });

   it('keeps both snippets left-to-right and copies the text currently displayed', async () => {
      const { fixture, root } = openGuide();
      const pre = root.querySelector('pre')!;
      const options =
         root.querySelectorAll<HTMLButtonElement>('[aria-pressed]');
      expect(pre.dir).toBe('ltr');
      expect(pre.textContent).toBe(examples[0].code);
      options[1].click();
      fixture.detectChanges();
      expect(pre.textContent).toBe(examples[1].code);
      expect(options[1].getAttribute('aria-pressed')).toBe('true');

      const clipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
      vi.stubGlobal(
         'navigator',
         Object.create(navigator, { clipboard: { value: clipboard } })
      );
      try {
         root.querySelector<HTMLButtonElement>('.toolbar button')!.click();
         await fixture.whenStable();
         fixture.detectChanges();
         expect(clipboard.writeText).toHaveBeenCalledWith(examples[1].code);
         expect(root.querySelector('[role="status"]')?.textContent).toContain(
            'control.docs.copied'
         );
         options[0].click();
         fixture.detectChanges();
         expect(
            root.querySelector('[role="status"]')?.textContent?.trim()
         ).toBe('');
      } finally {
         vi.unstubAllGlobals();
      }
   });
});
