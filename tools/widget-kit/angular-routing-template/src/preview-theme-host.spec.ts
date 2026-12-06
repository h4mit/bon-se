import '@angular/compiler';
import { afterEach, describe, expect, it } from 'vitest';
import {
   createPreviewThemeHost,
   PREVIEW_WIDGET_CONTEXT
} from './preview-theme-host';

describe('preview theme host', () => {
   afterEach(() => {
      document.documentElement.style.removeProperty('--color-primary');
      document.documentElement.style.removeProperty('--color-surface');
      document.documentElement.style.removeProperty('--color-text');
   });

   it('switches the preview context and CSS tokens', async () => {
      const element = document.createElement(
         'div'
      ) as unknown as HTMLElement & {
         widgetContext: typeof PREVIEW_WIDGET_CONTEXT;
      };
      element.widgetContext = PREVIEW_WIDGET_CONTEXT;
      const host = createPreviewThemeHost(element);

      await host.execute({
         action: 'portal.theme.set',
         payload: { name: 'sport' }
      });

      expect(element.widgetContext.theme?.name).toBe('sport');
      expect(
         document.documentElement.style.getPropertyValue('--color-primary')
      ).toBe('#2563eb');
   });

   it('switches the preview theme mode', async () => {
      const element = document.createElement(
         'div'
      ) as unknown as HTMLElement & {
         widgetContext: typeof PREVIEW_WIDGET_CONTEXT;
      };
      element.widgetContext = PREVIEW_WIDGET_CONTEXT;
      const host = createPreviewThemeHost(element);

      await expect(
         host.execute({
            action: 'portal.theme-mode.set',
            payload: { mode: 'dark' }
         })
      ).resolves.toEqual([{ mode: 'dark' }]);

      expect(element.widgetContext.theme).toMatchObject({
         name: 'default',
         mode: 'dark',
         resolvedMode: 'dark'
      });
      expect(document.documentElement.dataset.theme).toBe('dark');

      await host.execute({
         action: 'portal.theme-mode.set',
         payload: { mode: 'light' }
      });
      expect(
         document.documentElement.style.getPropertyValue('--color-surface')
      ).toBe('');
      expect(element.widgetContext.theme?.resolvedMode).toBe('light');
   });

   it('rejects an unknown theme mode', async () => {
      const host = createPreviewThemeHost(document.createElement('div'));

      await expect(
         host.execute({
            action: 'portal.theme-mode.set',
            payload: { mode: 'sepia' }
         })
      ).rejects.toThrow('invalid_portal_theme_mode');
   });

   it('rejects intents the preview does not implement', async () => {
      const host = createPreviewThemeHost(document.createElement('div'));

      await expect(host.execute({ action: 'portal.unknown' })).rejects.toThrow(
         'unsupported_intent_action: portal.unknown'
      );
   });
});
