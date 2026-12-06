import {
   Component,
   computed,
   linkedSignal,
   model,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import { DEFAULT_THEME_TOKENS } from '../../utils/portal-brandbook';
import { describeThemeToken } from '../../utils/portal-token-descriptions';
import { PortalThemeDefinition } from '../../types/portal-manager.types';

@Component({
   selector: 'mcp-portal-theme-editor',
   templateUrl: './portal-theme-editor.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './portal-theme-editor.scss'
})
export class PortalThemeEditor {
   readonly themes = model.required<PortalThemeDefinition[]>();
   readonly defaultTheme = model.required<string>();
   readonly activeName = linkedSignal(() => this.defaultTheme());
   readonly themeName = signal('');
   readonly tokenName = signal('');
   readonly tokenValue = signal('');
   readonly error = signal('');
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
            description: describeThemeToken(name)
         }))
   );

   addTheme(): void {
      const name = this.themeName().trim().toLowerCase();
      if (this.themes().length >= 12) {
         this.error.set('حداکثر ۱۲ پالت برای هر پورتال قابل تعریف است.');
      } else {
         if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) {
            this.error.set('نام پالت باید انگلیسی و با حروف کوچک باشد.');
         } else {
            if (this.themes().some(theme => theme.name === name)) {
               this.error.set('این نام پالت قبلاً ثبت شده است.');
            } else {
               const source =
                  this.activeTheme()?.tokens ?? DEFAULT_THEME_TOKENS;
               this.themes.update(items => [
                  ...items,
                  { name, tokens: { ...source } }
               ]);
               this.activeName.set(name);
               this.themeName.set('');
               this.error.set('');
            }
         }
      }
   }
   removeTheme(name: string): void {
      if (this.themes().length === 1) {
         this.error.set('هر پورتال باید حداقل یک پالت داشته باشد.');
      } else {
         const remaining = this.themes().filter(theme => theme.name !== name);
         this.themes.set(remaining);
         if (this.defaultTheme() === name)
            this.defaultTheme.set(remaining[0].name);
         this.activeName.set(this.defaultTheme());
      }
   }
   selectTheme(name: string): void {
      this.activeName.set(name);
      this.error.set('');
   }
   setDefault(name: string): void {
      this.defaultTheme.set(name);
   }
   renameTheme(currentName: string, value: string): void {
      const name = value.trim().toLowerCase();
      if (!/^[a-z][a-z0-9-]{0,39}$/.test(name)) {
         this.error.set('نام پالت باید انگلیسی و با حروف کوچک باشد.');
      } else {
         if (
            name !== currentName &&
            this.themes().some(item => item.name === name)
         ) {
            this.error.set('این نام پالت قبلاً ثبت شده است.');
         } else {
            this.themes.update(items =>
               items.map(item =>
                  item.name === currentName ? { ...item, name } : item
               )
            );
            if (this.defaultTheme() === currentName)
               this.defaultTheme.set(name);
            this.activeName.set(name);
            this.error.set('');
         }
      }
   }
   updateToken(name: string, value: string): void {
      if (!value.trim() || value.length > 200) {
         this.error.set('مقدار توکن باید بین ۱ تا ۲۰۰ نویسه باشد.');
      } else {
         this.patchActive(tokens => ({ ...tokens, [name]: value }));
         this.error.set('');
      }
   }
   addToken(): void {
      const name = this.tokenName().trim();
      const value = this.tokenValue().trim();
      if (!/^--[a-z][a-z0-9-]{1,63}$/.test(name) || !value) {
         this.error.set('نام توکن باید با -- شروع شود و مقدار خالی نباشد.');
      } else {
         if (value.length > 200) {
            this.error.set('مقدار توکن باید حداکثر ۲۰۰ نویسه باشد.');
         } else {
            const activeTokens = this.activeTheme()?.tokens ?? {};
            if (this.tokens().length >= 150 && !(name in activeTokens)) {
               this.error.set('حداکثر ۱۵۰ توکن برای هر پالت قابل تعریف است.');
            } else {
               this.updateToken(name, value);
               this.tokenName.set('');
               this.tokenValue.set('');
               this.error.set('');
            }
         }
      }
   }

   removeToken(name: string): void {
      this.patchActive(tokens =>
         Object.fromEntries(
            Object.entries(tokens).filter(([key]) => key !== name)
         )
      );
   }

   /**
    * Downloads the active palette's tokens as JSON (`{ palette, tokens }`, sorted by name).
    * The API still calls palettes themes; a theme is the light/dark/system mode.
    */
   exportTokens(): void {
      const theme = this.activeTheme();
      if (theme) {
         const url = URL.createObjectURL(
            new Blob([themeTokensJson(theme)], { type: 'application/json' })
         );
         const link = document.createElement('a');
         link.href = url;
         link.download = `palette-${theme.name}.json`;
         link.click();
         URL.revokeObjectURL(url);
      }
   }

   isHex(value: string): boolean {
      return /^#[0-9a-f]{6}$/i.test(value);
   }

   private patchActive(
      update: (tokens: Record<string, string>) => Record<string, string>
   ): void {
      const name = this.activeTheme()?.name;
      if (name) {
         this.themes.update(items =>
            items.map(theme =>
               theme.name === name
                  ? { ...theme, tokens: update(theme.tokens) }
                  : theme
            )
         );
      }
   }
}

/** The JSON the palette editor exports: the palette name and its tokens sorted by name. */
export function themeTokensJson(theme: PortalThemeDefinition): string {
   const tokens = Object.fromEntries(
      Object.entries(theme.tokens).sort(([a], [b]) => a.localeCompare(b))
   );
   return `${JSON.stringify({ palette: theme.name, tokens }, null, 2)}\n`;
}
