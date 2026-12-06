import {
   Component,
   computed,
   inject,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import { AdminControlService } from '@metabase-workspace/control/client';
import {
   AppSettingsService,
   LanguageService,
   RuntimeConfigService,
   SupportedLocale,
   ThemeName,
   TranslatePipe
} from '@metabase-workspace/meta/core';
import {
   CurrencyBase,
   FontFamily,
   FontScale
} from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';

@Component({
   selector: 'lib-global-settings-widget',
   imports: [TranslatePipe],
   templateUrl: './global-settings.widget.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './global-settings.widget.scss'
})
export class GlobalSettingsWidget {
   private readonly settings = inject(AppSettingsService);
   private readonly language = inject(LanguageService);
   private readonly admin = inject(AdminControlService);
   private readonly runtime = inject(RuntimeConfigService);

   readonly state = this.settings.settings;
   readonly localeOptions: SupportedLocale[] = ['fa', 'en'];
   readonly themeOptions = computed<ThemeName[]>(() => {
      const branding = this.runtime.config().branding;
      const themes = branding?.themes?.map(theme => theme.name) ?? [];
      if (themes.length) return themes;
      return branding?.supportedThemes?.length
         ? branding.supportedThemes
         : ['default'];
   });
   readonly currencyOptions: CurrencyBase[] = ['irr', 'toman'];
   readonly fontFamilyOptions: FontFamily[] = ['yekan-bakh', 'system'];
   readonly fontScaleOptions: FontScale[] = ['sm', 'md', 'lg'];
   readonly savingVersion = signal(false);
   readonly savingBinding = signal(false);
   readonly widgetVersions = signal<{ widgetId: string; version: string }[]>(
      []
   );
   readonly widgetBindings = signal<
      {
         portalName: string;
         widgetId: string;
         serviceId: string;
         methods: string[];
         queryParams: string[];
         intentActions: string[];
      }[]
   >([]);
   readonly versionForm = signal({ widgetId: '', version: '' });
   readonly bindingForm = signal({
      portalName: '',
      widgetId: '',
      serviceId: '',
      methods: 'GET',
      queryParams: '',
      intentActions: ''
   });

   constructor() {
      void this.loadAdminData();
      this.bindingForm.update(value => ({
         ...value,
         portalName: this.runtime.config().tenantId
      }));
   }

   optionKey(group: string, value: string): string {
      return `settings.${group}.${value}`;
   }
   setTheme(theme: ThemeName): void {
      this.settings.setTheme(theme);
   }
   setLocale(locale: SupportedLocale): void {
      this.language.setLocale(locale);
   }
   setCurrencyBase(currencyBase: CurrencyBase): void {
      this.settings.setCurrencyBase(currencyBase);
   }
   setFontFamily(fontFamily: FontFamily): void {
      this.settings.setFontFamily(fontFamily);
   }
   setFontScale(fontScale: FontScale): void {
      this.settings.setFontScale(fontScale);
   }
   updateVersionField(field: 'widgetId' | 'version', value: string): void {
      this.versionForm.update(state => ({ ...state, [field]: value }));
   }
   updateBindingField(field: string, value: string): void {
      this.bindingForm.update(state => ({ ...state, [field]: value }));
   }
   async saveWidgetVersion(): Promise<void> {
      const payload = this.versionForm();
      if (payload.widgetId && payload.version) {
         this.savingVersion.set(true);
         await firstValueFrom(this.admin.setWidgetVersion(payload));
         this.versionForm.set({ widgetId: '', version: '' });
         await this.refreshVersions();
         this.savingVersion.set(false);
      }
   }
   async saveWidgetBinding(): Promise<void> {
      const data = this.bindingForm();
      if (data.portalName && data.widgetId && data.serviceId) {
         this.savingBinding.set(true);
         await firstValueFrom(
            this.admin.upsertWidgetBinding({
               portalName: data.portalName,
               widgetId: data.widgetId,
               serviceId: data.serviceId,
               methods: this.toList(data.methods),
               queryParams: this.toList(data.queryParams),
               intentActions: this.toList(data.intentActions)
            })
         );
         await this.refreshBindings(data.portalName);
         this.savingBinding.set(false);
      }
   }
   private async loadAdminData(): Promise<void> {
      await this.refreshVersions();
      await this.refreshBindings(this.runtime.config().tenantId);
   }
   private async refreshVersions(): Promise<void> {
      this.widgetVersions.set(
         await firstValueFrom(this.admin.listWidgetVersions())
      );
   }
   private async refreshBindings(portalName: string): Promise<void> {
      this.widgetBindings.set(
         await firstValueFrom(this.admin.listWidgetBindings(portalName))
      );
   }
   private toList(value: string): string[] {
      return value
         .split(',')
         .map(x => x.trim())
         .filter(Boolean);
   }
}
