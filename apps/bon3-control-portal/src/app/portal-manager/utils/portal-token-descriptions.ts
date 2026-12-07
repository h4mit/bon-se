import type { LocalizationService } from '@bon3/core';

export function describeThemeToken(
   token: string,
   i18n: Pick<LocalizationService, 't'>
): string {
   const key = `control.theme.token.${token.replace(/^--/, '')}`;
   const description = i18n.t(key);
   if (description !== key) return description;
   const shade =
      /^--color-(primary|secondary|neutral|error|warning|info|success)-(50|[1-9]00)$/.exec(
         token
      );
   if (shade) {
      return i18n.t('control.theme.shade', {
         role: i18n.t(`control.theme.role.${shade[1]}`),
         use: i18n.t(`control.theme.step.${shade[2]}`)
      });
   }
   return i18n.t('control.theme.custom');
}
