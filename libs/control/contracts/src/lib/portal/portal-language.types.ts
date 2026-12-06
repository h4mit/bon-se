import type { PortalLanguageOption } from './types/portal-language.types';

export const PORTAL_LANGUAGES: PortalLanguageOption[] = [
   { code: 'fa', label: 'فارسی' },
   { code: 'en', label: 'English' }
];

export const PORTAL_LANGUAGE_CODES = PORTAL_LANGUAGES.map(
   language => language.code
);
