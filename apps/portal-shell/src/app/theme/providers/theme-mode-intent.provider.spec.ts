import { Injector } from '@angular/core';
import {
   AppSettingsService,
   INTENT_HANDLERS
} from '@metabase-workspace/meta/core';
import { WIDGET_THEME_ACTIONS } from '@metabase-workspace/meta/widget-contracts';
import { describe, expect, it, vi } from 'vitest';
import { provideThemeModeIntent } from './theme-mode-intent.provider';

describe('provideThemeModeIntent', () => {
   it('resolves without eagerly constructing portal settings', () => {
      const injector = Injector.create({
         providers: [provideThemeModeIntent()]
      });

      expect(injector.get(INTENT_HANDLERS)).toHaveLength(1);
   });

   it.each(['light', 'dark', 'system'])('sets the %s mode', async mode => {
      const setThemeMode = vi.fn();
      const handler = createHandler(setThemeMode);

      await expect(
         Promise.resolve(handler.handle({ mode }, {}))
      ).resolves.toEqual({ mode });
      expect(setThemeMode).toHaveBeenCalledWith(mode);
      expect(handler.action).toBe(WIDGET_THEME_ACTIONS.setMode);
   });

   it.each([{ mode: 'sport' }, { name: 'dark' }, null, 'dark'])(
      'rejects %j',
      async payload => {
         const setThemeMode = vi.fn();
         const handler = createHandler(setThemeMode);

         await expect(
            Promise.resolve().then(() => handler.handle(payload, {}))
         ).rejects.toThrow('invalid_portal_theme_mode');
         expect(setThemeMode).not.toHaveBeenCalled();
      }
   );
});

function createHandler(setThemeMode: ReturnType<typeof vi.fn>) {
   const injector = Injector.create({
      providers: [
         provideThemeModeIntent(),
         { provide: AppSettingsService, useValue: { setThemeMode } }
      ]
   });
   return injector.get(INTENT_HANDLERS)[0];
}
