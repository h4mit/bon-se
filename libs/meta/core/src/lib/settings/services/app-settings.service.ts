import {
   STORAGE_KEY,
   DIR_BY_LOCALE,
   FONT_FAMILY_TOKENS,
   FONT_SCALE_TOKENS,
   SETTINGS_OWNED_STYLE_TOKENS,
   THEME_TOKENS,
   DARK_MODE_TOKENS,
   DEFAULT_THEME_MODE
} from '../constants/settings-style.constants';
import { readStoredSettings } from '../utils/read-stored-settings';
import type {
   AppSettingsState,
   SettingsChangedPayload
} from '../types/app-settings.service.types';
import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import type { RuntimeConfig } from '../../runtime/types/runtime-config.types';
import type {
   CurrencyBase,
   FontFamily,
   FontScale,
   ResolvedThemeMode,
   ThemeMode,
   ThemeName
} from '../types/settings.types';
import { isSupportedLocale } from '../../i18n/utils/i18n-hub';
import type { SupportedLocale } from '../../i18n/types/i18n-hub.types';
import { IntentBus } from '../../intents/services/intent-bus.service';
import { SystemColorSchemeService } from './system-color-scheme.service';
import { THEME_MODE_ENABLED } from '../tokens/theme-mode-enabled.token';

@Injectable({ providedIn: 'root' })
export class AppSettingsService {
   private readonly doc = inject(DOCUMENT);
   private readonly runtimeLocaleState = signal<SupportedLocale | null>(null);
   private readonly tenantIdState = signal<string | null>(null);
   private readonly themeTokensState = signal<
      Record<string, Record<string, string>>
   >({});
   private readonly appliedTokenNames = new Set<string>();
   private readonly intentBus = inject(IntentBus);
   private readonly systemColorScheme = inject(SystemColorSchemeService);
   private readonly themeModeEnabled = inject(THEME_MODE_ENABLED);
   private readonly state = signal<AppSettingsState | null>(null);
   readonly hydrated = computed(() => this.state() !== null);
   readonly settings = computed(() => {
      const settings = this.state();
      if (!settings)
         throw new Error('Application settings are not hydrated yet');
      return settings;
   });
   readonly runtimeLocale = computed(() => {
      const locale = this.runtimeLocaleState();
      if (!locale) throw new Error('Application settings are not hydrated yet');
      return locale;
   });
   /** Light or dark as painted: `system` resolves to the device setting. */
   readonly resolvedThemeMode = computed<ResolvedThemeMode>(() => {
      if (!this.themeModeEnabled) return 'light';
      const mode = this.settings().themeMode;
      return mode === 'system' ? this.systemColorScheme.scheme() : mode;
   });
   readonly localeNeedsReload = computed(
      () => this.settings().locale !== this.runtimeLocale()
   );

   constructor() {
      effect(() => {
         const settings = this.state();
         if (settings) this.apply(settings, this.resolvedThemeMode());
      });
   }

   hydrate(config: RuntimeConfig): void {
      this.tenantIdState.set(config.tenantId);
      this.runtimeLocaleState.set(config.locale);
      const stored = this.readStored();
      const themes = config.branding?.themes ?? [];
      const supportedThemes = themes.length
         ? themes.map(theme => theme.name)
         : (config.branding?.supportedThemes ?? []);
      let finalTheme =
         stored.theme || config.branding?.defaultTheme || config.theme;

      if (supportedThemes.length && !supportedThemes.includes(finalTheme)) {
         finalTheme = config.branding?.defaultTheme ?? config.theme;
         if (!supportedThemes.includes(finalTheme)) {
            throw new Error('Configured theme is not supported by the portal');
         }
      }

      const next: AppSettingsState = {
         ...config.settings,
         ...stored,
         theme: finalTheme,
         themeMode: stored.themeMode ?? DEFAULT_THEME_MODE,
         locale: config.locale
      };

      this.themeTokensState.set(
         themes.length
            ? Object.fromEntries(
                 themes.map(theme => [theme.name, theme.tokens])
              )
            : {
                 [finalTheme]: config.branding?.themeTokens ?? {}
              }
      );
      this.state.set(next);
   }

   setTheme(theme: ThemeName): void {
      this.patch({ theme });
   }
   setThemeMode(themeMode: ThemeMode): void {
      this.patch({ themeMode });
   }
   setLocale(locale: SupportedLocale): void {
      this.patch({ locale });
      this.navigateToLocale(locale);
   }
   setCurrencyBase(currencyBase: CurrencyBase): void {
      this.patch({ currencyBase });
   }
   setFontScale(fontScale: FontScale): void {
      this.patch({ fontScale });
   }
   setFontFamily(fontFamily: FontFamily): void {
      this.patch({ fontFamily });
   }

   private patch(partial: Partial<AppSettingsState>): void {
      const previous = this.settings();
      const next = { ...previous, ...partial };
      const changedKeys = (
         Object.keys(partial) as (keyof AppSettingsState)[]
      ).filter(key => previous[key] !== next[key]);
      if (changedKeys.length !== 0) {
         this.state.set(next);

         const key = `${STORAGE_KEY}.${this.tenantIdState()}`;
         localStorage.setItem(key, JSON.stringify(next));
         void this.intentBus.dispatch({
            action: 'settings.changed',
            payload: {
               changedKeys,
               previous,
               current: next
            } as SettingsChangedPayload,
            context: {
               sourceServiceId: 'global-settings',
               totalSteps: 1,
               currentStep: 1
            }
         });
      }
   }

   private readStored(): Partial<AppSettingsState> {
      try {
         const key = `${STORAGE_KEY}.${this.tenantIdState()}`;
         const saved =
            localStorage.getItem(key) ?? localStorage.getItem(STORAGE_KEY);
         return saved ? readStoredSettings(JSON.parse(saved)) : {};
      } catch {
         return {};
      }
   }

   private navigateToLocale(locale: SupportedLocale): void {
      if (locale !== this.runtimeLocale()) {
         const url = new URL(this.doc.location.href);
         const segments = url.pathname.split('/').filter(Boolean);
         const localeIndex = segments.findIndex(segment =>
            isSupportedLocale(segment)
         );

         if (localeIndex >= 0) {
            segments[localeIndex] = locale;
            url.pathname = `/${segments.join('/')}`;
            this.doc.location.href = url.toString();
         } else {
            this.doc.location.reload();
         }
      }
   }

   private apply(state: AppSettingsState, mode: ResolvedThemeMode): void {
      const root = this.doc.documentElement;
      const activeTheme = state.theme;
      // Teyf and the shell style dark mode from [data-theme='dark'].
      root.setAttribute('data-theme', mode);
      root.setAttribute('data-palette', activeTheme);
      root.style.colorScheme = mode;
      root.setAttribute('lang', state.locale);
      root.setAttribute('dir', DIR_BY_LOCALE[state.locale]);
      root.style.setProperty(
         '--app-font-family',
         FONT_FAMILY_TOKENS[state.fontFamily]
      );
      root.style.setProperty(
         '--app-font-scale',
         FONT_SCALE_TOKENS[state.fontScale]
      );
      const dbTokens = this.themeTokensState()[activeTheme] ?? {};
      for (const token of this.appliedTokenNames) {
         root.style.removeProperty(token);
      }
      this.appliedTokenNames.clear();
      const currentThemeTokens = THEME_TOKENS[activeTheme] ?? {};
      for (const [token, value] of Object.entries(currentThemeTokens)) {
         root.style.setProperty(token, value);
         this.appliedTokenNames.add(token);
      }
      for (const [token, value] of Object.entries(dbTokens)) {
         if (SETTINGS_OWNED_STYLE_TOKENS.has(token)) continue;
         root.style.setProperty(token, value);
         this.appliedTokenNames.add(token);
      }
      if (mode === 'dark') {
         for (const [token, value] of Object.entries(DARK_MODE_TOKENS)) {
            root.style.setProperty(token, value);
            this.appliedTokenNames.add(token);
         }
      }
      const activeTokens = { ...currentThemeTokens, ...dbTokens };
      for (const [token, value] of Object.entries(activeTokens)) {
         if (token.startsWith('--color-success')) {
            const teyfToken = token.replace('--color-', '--teyf-color-');
            root.style.setProperty(teyfToken, value);
            this.appliedTokenNames.add(teyfToken);
         }
      }
      const primaryColor =
         dbTokens['--color-primary-500'] ||
         currentThemeTokens['--color-primary-500'] ||
         dbTokens['--color-primary'] ||
         currentThemeTokens['--color-primary'];
      const primaryDarker =
         dbTokens['--color-primary-700'] ||
         currentThemeTokens['--color-primary-700'] ||
         primaryColor;
      if (primaryColor) {
         root.style.setProperty('--color-primary', primaryColor);
         root.style.setProperty('--brand-primary', primaryColor);
         this.appliedTokenNames.add('--color-primary');
         this.appliedTokenNames.add('--brand-primary');
         if (primaryDarker) {
            root.style.setProperty(
               '--brand-gradient',
               `linear-gradient(135deg, ${primaryColor}, ${primaryDarker})`
            );
            this.appliedTokenNames.add('--brand-gradient');
         }
      }
      if (dbTokens['--color-secondary-500']) {
         root.style.setProperty(
            '--color-secondary',
            dbTokens['--color-secondary-500']
         );
         this.appliedTokenNames.add('--color-secondary');
      }
   }
}
