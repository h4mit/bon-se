import type { RuntimeConfig } from '../types/runtime-config.types';
import { isSupportedLocale } from '../../i18n/utils/i18n-hub';
export function assertRuntimeConfig(
   value: unknown
): asserts value is RuntimeConfig {
   const config = value as Partial<RuntimeConfig> | null;
   const problems = [
      typeof config?.tenantId !== 'string' && 'tenantId',
      !isSupportedLocale(config?.locale ?? '') && 'locale',
      typeof config?.theme !== 'string' && 'theme',
      (typeof config?.settings !== 'object' || !config.settings) && 'settings',
      (typeof config?.features !== 'object' || !config.features) && 'features'
   ].filter(Boolean);
   if (config?.settings && typeof config.settings === 'object') {
      const { currencyBase, fontScale, fontFamily } = config.settings;
      if (currencyBase !== 'irr' && currencyBase !== 'toman')
         problems.push('settings.currencyBase');
      if (fontScale !== 'sm' && fontScale !== 'md' && fontScale !== 'lg')
         problems.push('settings.fontScale');
      if (fontFamily !== 'yekan-bakh' && fontFamily !== 'system')
         problems.push('settings.fontFamily');
   }
   if (problems.length) {
      throw new Error(
         `Invalid /config/runtime-config.json: ${problems.join(', ')}`
      );
   }
}
