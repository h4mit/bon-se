import { Injector } from '@angular/core';
import {
   INTENT_HANDLERS,
   RuntimeConfigService
} from '@metabase-workspace/meta/core';
import { WIDGET_THEME_ACTIONS } from '@metabase-workspace/meta/widget-contracts';
import { describe, expect, it, vi } from 'vitest';
import { provideThemeIntent } from './theme-intent.provider';
import { PortalThemePreferenceService } from '../services/portal-theme-preference.service';

describe('provideThemeIntent', () => {
   it('resolves without eagerly constructing portal settings', () => {
      const injector = Injector.create({ providers: [provideThemeIntent()] });

      expect(injector.get(INTENT_HANDLERS)).toHaveLength(1);
   });

   it('sets a supported portal theme', async () => {
      const setTheme = vi.fn();
      const handler = createHandler(setTheme);

      await expect(handler.handle({ name: 'sport' }, {})).resolves.toEqual({
         name: 'sport'
      });
      expect(setTheme).toHaveBeenCalledWith('sport');
      expect(handler.action).toBe(WIDGET_THEME_ACTIONS.set);
   });

   it('rejects a theme outside the portal configuration', async () => {
      const handler = createHandler(vi.fn());

      await expect(handler.handle({ name: 'unknown' }, {})).rejects.toThrow(
         'unsupported_portal_theme'
      );
   });
});

function createHandler(setTheme: ReturnType<typeof vi.fn>) {
   const injector = Injector.create({
      providers: [
         provideThemeIntent(),
         {
            provide: PortalThemePreferenceService,
            useValue: { set: setTheme.mockImplementation(async name => name) }
         },
         {
            provide: RuntimeConfigService,
            useValue: {
               config: () => ({
                  theme: 'default',
                  branding: {
                     defaultTheme: 'default',
                     themes: [
                        { name: 'default', tokens: {} },
                        { name: 'sport', tokens: {} }
                     ]
                  }
               })
            }
         }
      ]
   });
   return injector.get(INTENT_HANDLERS)[0];
}
