import type { WidgetHostApi } from './widget-contract';
import { WidgetThemeService } from './widget-theme.service';
import { describe, expect, it, vi } from 'vitest';

describe('WidgetThemeService', () => {
   it('uses default before the host context is connected', () => {
      expect(new WidgetThemeService().name()).toBe('default');
   });

   it('exposes the active theme name and tokens from the host context', () => {
      const service = new WidgetThemeService();

      service.connect(
         {
            locale: 'fa',
            dir: 'rtl',
            portalName: 'metabank',
            channel: 'web',
            theme: {
               name: 'night',
               tokens: { '--color-bg': '#111111' }
            }
         },
         null
      );

      expect(service.name()).toBe('night');
      expect(service.is('night')).toBe(true);
      expect(service.token('--color-bg')).toBe('#111111');
   });

   it('asks the host to set the active portal theme', async () => {
      const execute = vi.fn().mockResolvedValue([{ name: 'sport' }]);
      const host = { version: '1', execute } as unknown as WidgetHostApi;
      const service = new WidgetThemeService();

      service.connect(null, host);
      await service.set('sport');

      expect(execute).toHaveBeenCalledWith({
         action: 'portal.theme.set',
         payload: { name: 'sport' }
      });
   });

   it('follows the device until the host reports a theme mode', () => {
      const service = new WidgetThemeService();

      expect(service.mode()).toBe('system');
      expect(service.resolvedMode()).toBe('light');

      service.connect(
         {
            theme: {
               name: 'default',
               tokens: {},
               mode: 'system',
               resolvedMode: 'dark'
            }
         },
         null
      );

      expect(service.mode()).toBe('system');
      expect(service.resolvedMode()).toBe('dark');
   });

   it('asks the host to set the theme mode', async () => {
      const execute = vi.fn().mockResolvedValue([{ mode: 'dark' }]);
      const host = { version: '1', execute } as unknown as WidgetHostApi;
      const service = new WidgetThemeService();

      service.connect(null, host);
      await service.setMode('dark');

      expect(execute).toHaveBeenCalledWith({
         action: 'portal.theme-mode.set',
         payload: { mode: 'dark' }
      });
   });

   it('rejects a host that does not support theme modes', async () => {
      const execute = vi.fn().mockResolvedValue([]);
      const host = { version: '1', execute } as unknown as WidgetHostApi;
      const service = new WidgetThemeService();

      service.connect(null, host);

      await expect(service.setMode('light')).rejects.toThrow(
         'theme_mode_action_unsupported'
      );
   });
});
