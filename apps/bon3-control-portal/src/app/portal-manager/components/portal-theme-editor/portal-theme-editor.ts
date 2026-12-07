import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   linkedSignal,
   model,
   signal
} from '@angular/core';
import { LocalizationService } from '@bon3/core';
import { DEFAULT_THEME_TOKENS } from '../../utils/portal-brandbook';
import { describeThemeToken } from '../../utils/portal-token-descriptions';
import {
   exportThemeTokens,
   paletteNameError
} from '../../utils/portal-theme-actions';
import type { PortalThemeDefinition } from '../../types/portal-manager.types';

@Component({
   selector: 'mcp-portal-theme-editor',
   templateUrl: './portal-theme-editor.html',
   styleUrl: './portal-theme-editor.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortalThemeEditor {
   readonly i18n = inject(LocalizationService);
   readonly themes = model.required<PortalThemeDefinition[]>();
   readonly defaultTheme = model.required<string>();
   readonly activeName = linkedSignal(() => this.defaultTheme());
   readonly themeName = signal('');
   readonly tokenName = signal('');
   readonly tokenValue = signal('');
   readonly error = signal('');
   readonly exportTokens = exportThemeTokens;
   readonly activeTheme = computed(
      () =>
         this.themes().find(theme => theme.name === this.activeName()) ??
         this.themes()[0]
   );
   readonly tokens = computed(() =>
      Object.entries(this.activeTheme()?.tokens ?? {})
         .sort(([a], [b]) => a.localeCompare(b))
         .map(([name, value]) => ({
            name,
            value,
            isColor: /^#[0-9a-f]{6}$/i.test(value),
            description: describeThemeToken(name, this.i18n)
         }))
   );

   addTheme(): void {
      const name = this.themeName().trim().toLowerCase();
      const error =
         this.themes().length >= 12
            ? 'error.limit'
            : paletteNameError(name, this.themes());
      this.error.set(error);
      if (!error) {
         const source = this.activeTheme()?.tokens ?? DEFAULT_THEME_TOKENS;
         this.themes.update(items => [
            ...items,
            { name, tokens: { ...source } }
         ]);
         this.selectTheme(name);
         this.themeName.set('');
      }
   }

   removeTheme(name: string): void {
      if (this.themes().length === 1) this.error.set('error.last');
      else {
         const remaining = this.themes().filter(theme => theme.name !== name);
         this.themes.set(remaining);
         if (this.defaultTheme() === name)
            this.defaultTheme.set(remaining[0].name);
         this.selectTheme(this.defaultTheme());
      }
   }

   selectTheme(name: string): void {
      this.activeName.set(name);
      this.error.set('');
   }

   renameTheme(current: string, value: string): void {
      const name = value.trim().toLowerCase();
      const error = paletteNameError(name, this.themes(), current);
      this.error.set(error);
      if (!error) {
         this.themes.update(items =>
            items.map(item =>
               item.name === current ? { ...item, name } : item
            )
         );
         if (this.defaultTheme() === current) this.defaultTheme.set(name);
         this.selectTheme(name);
      }
   }

   updateToken(name: string, value: string): void {
      if (!value.trim() || value.length > 200) this.error.set('error.value');
      else {
         this.patchActive(tokens => ({ ...tokens, [name]: value }));
         this.error.set('');
      }
   }

   addToken(): void {
      const name = this.tokenName().trim();
      const value = this.tokenValue().trim();
      if (!/^--[a-z][a-z0-9-]{1,63}$/.test(name) || !value)
         this.error.set('error.token');
      else if (value.length > 200) this.error.set('error.value');
      else if (
         this.tokens().length >= 150 &&
         !(name in (this.activeTheme()?.tokens ?? {}))
      )
         this.error.set('error.token_limit');
      else {
         this.updateToken(name, value);
         this.tokenName.set('');
         this.tokenValue.set('');
      }
   }

   removeToken(name: string): void {
      this.patchActive(tokens =>
         Object.fromEntries(
            Object.entries(tokens).filter(([key]) => key !== name)
         )
      );
   }

   private patchActive(
      update: (tokens: Record<string, string>) => Record<string, string>
   ): void {
      const name = this.activeTheme()?.name;
      if (name)
         this.themes.update(items =>
            items.map(theme =>
               theme.name === name
                  ? { ...theme, tokens: update(theme.tokens) }
                  : theme
            )
         );
   }
}
