import {
   Component,
   DestroyRef,
   inject,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import {
   ActivatedRoute,
   NavigationEnd,
   Router,
   RouterLink
} from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DEFAULT_THEME_TOKENS } from '../../utils/portal-brandbook';
import {
   LocalizationService,
   ToastService
} from '@metabase-workspace/meta/core';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import {
   JalaliDatePipe,
   type WidgetReleaseItem
} from '@metabase-workspace/control/client';
import {
   OMNI_CHANNELS,
   PORTAL_LANGUAGES
} from '@metabase-workspace/control/contracts';
import { CdkOverlayOrigin, OverlayModule } from '@angular/cdk/overlay';
import {
   PortalItem,
   PortalMode,
   PortalThemeDefinition
} from '../../types/portal-manager.types';
import { PortalManagerApiService } from '../../services/portal-manager-api.service';
import { PortalManagerFormService } from '../../services/portal-manager-form.service';
import { PortalThemeEditor } from '../portal-theme-editor/portal-theme-editor';
import {
   IMAGE_ASSET_FILE_ACCEPT,
   isSupportedImageAssetMetadata
} from '@metabase-workspace/control/validators';

@Component({
   selector: 'mcp-portal-manager',
   imports: [
      ReactiveFormsModule,
      RouterLink,
      OverlayModule,
      JalaliDatePipe,
      PortalThemeEditor
   ],
   templateUrl: './portal-manager.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './portal-manager.scss'
})
export class PortalManager {
   private readonly api = inject(PortalManagerApiService);
   private readonly formState = inject(PortalManagerFormService);
   private readonly route = inject(ActivatedRoute);
   private readonly router = inject(Router);
   private readonly i18n = inject(LocalizationService);
   private readonly toast = inject(ToastService);
   private readonly portalSelection = inject(ControlPortalSelectionService);
   private readonly destroyRef = inject(DestroyRef);
   private logoObjectUrl: string | null = null;
   private faviconObjectUrl: string | null = null;

   readonly portals = signal<PortalItem[]>([]);
   readonly deleteCandidate = signal<string | null>(null);
   readonly deleting = signal(false);
   readonly availableAuthWidgets = signal<WidgetReleaseItem[]>([]);
   readonly mode = signal<PortalMode>('list');
   readonly saving = signal(false);
   readonly uploadingLogo = signal(false);
   readonly logoPreviewUrl = signal<string | null>(null);
   readonly uploadingFavicon = signal(false);
   readonly faviconPreviewUrl = signal<string | null>(null);
   readonly errorKey = signal<string | null>(null);
   readonly themes = signal<PortalThemeDefinition[]>(this.defaultThemes());
   readonly defaultTheme = signal('default');
   readonly availableChannels = signal(OMNI_CHANNELS);
   readonly availableLangs = signal(PORTAL_LANGUAGES);
   readonly availableTypes = signal([
      'retail',
      'business',
      'family',
      'private',
      'partner'
   ]);
   readonly availableStatuses = signal(['active', 'paused', 'archived']);
   readonly channelDropdownOpen = signal(false);
   readonly typeDropdownOpen = signal(false);
   readonly statusDropdownOpen = signal(false);
   readonly langDropdownOpen = signal(false);
   readonly domainsDropdownOpen = signal(false);
   readonly triggerWidth = signal<number>(0);
   readonly imageFileAccept = IMAGE_ASSET_FILE_ACCEPT;

   readonly form = this.formState.form;

   constructor() {
      this.destroyRef.onDestroy(() => {
         this.revokeLogoObjectUrl();
         this.revokeFaviconObjectUrl();
      });
      void this.bootstrap();
      this.router.events
         .pipe(
            filter(event => event instanceof NavigationEnd),
            takeUntilDestroyed()
         )
         .subscribe(() => void this.bootstrap());
      this.form.controls.logoKey.valueChanges.subscribe(key => {
         if (key) {
            if (!this.uploadingLogo()) {
               this.logoPreviewUrl.set(this.api.assetUrl(key));
            }
         } else {
            this.logoPreviewUrl.set(null);
         }
      });
      this.form.controls.faviconKey.valueChanges.subscribe(key => {
         if (key) {
            if (!this.uploadingFavicon()) {
               this.faviconPreviewUrl.set(this.api.assetUrl(key));
            }
         } else {
            this.faviconPreviewUrl.set(null);
         }
      });
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   portalUrl(): string {
      const portalName = this.form.controls.portalName.value
         .trim()
         .toLowerCase();
      const langs = this.form.controls.supportedLanguages.value as string[];
      const lang = langs.length > 0 ? langs[0] : 'fa';
      const route = `/${portalName}/${lang}/${this.form.controls.authWidgetId.value ? 'login' : 'dashboard'}`;
      if (typeof window === 'undefined') return route;
      const isAndroid = /android/i.test(window.navigator.userAgent);
      const origin =
         window.location.port === '4303'
            ? `http://${isAndroid ? '10.0.2.2' : '127.0.0.1'}:4200`
            : window.location.origin;
      return `${origin}${route}`;
   }

   isFormMode(): boolean {
      return this.mode() !== 'list';
   }

   isEditMode(): boolean {
      return this.mode() === 'edit';
   }

   hasAuthentication(portal: PortalItem): boolean {
      return Boolean(portal.authWidgetId);
   }

   toggleDropdown(
      state: import('@angular/core').WritableSignal<boolean>,
      trigger: CdkOverlayOrigin
   ): void {
      if (!state()) {
         this.triggerWidth.set(trigger.elementRef.nativeElement.offsetWidth);
         state.set(true);
      } else {
         state.set(false);
      }
   }

   toggleChannel(channel: string, event: Event): void {
      const isChecked = (event.target as HTMLInputElement).checked;
      const currentChannels = this.form.controls.channels.value as string[];
      if (isChecked) {
         this.form.controls.channels.setValue([...currentChannels, channel]);
      } else {
         this.form.controls.channels.setValue(
            currentChannels.filter(c => c !== channel)
         );
      }
   }

   addDomain(domain: string): void {
      const normalized = domain.trim().toLowerCase();
      if (normalized) {
         const current = this.form.controls.domains.value as string[];
         if (!current.includes(normalized)) {
            this.form.controls.domains.setValue([...current, normalized]);
         }
      }
   }

   removeDomain(domain: string): void {
      const current = this.form.controls.domains.value as string[];
      this.form.controls.domains.setValue(current.filter(d => d !== domain));
   }

   toggleLang(lang: string, event: Event): void {
      const isChecked = (event.target as HTMLInputElement).checked;
      const currentLangs = this.form.controls.supportedLanguages
         .value as string[];
      if (isChecked) {
         this.form.controls.supportedLanguages.setValue([
            ...currentLangs,
            lang
         ]);
      } else {
         this.form.controls.supportedLanguages.setValue(
            currentLangs.filter(l => l !== lang)
         );
      }
   }

   get selectedLanguagesText(): string {
      const langs = this.form.controls.supportedLanguages.value as string[];
      return langs
         .map(l => this.i18n.t(`control.portals.lang.${l}`) || l)
         .join('، ');
   }

   get domainsText(): string {
      const domains = this.form.controls.domains.value as string[];
      if (!domains || domains.length === 0)
         return this.i18n.t('control.portals.domains_empty') || 'بدون دامنه';
      return domains.join(' ، ');
   }

   async save(): Promise<void> {
      this.saving.set(true);
      this.errorKey.set(null);
      try {
         const value = this.form.getRawValue();
         const portalName = value.portalName.trim().toLowerCase();
         await this.api.save(
            portalName,
            this.formState.payload(
               this.portals(),
               this.defaultTheme(),
               this.themes()
            )
         );
         this.toast.success(this.text('control.portals.save_success'));
         await this.router.navigate(['/services/portals', portalName]);
         await this.bootstrap();
      } catch {
         this.errorKey.set('error.unexpected');
         this.toast.error(this.text('control.portals.save_failed'));
      } finally {
         this.saving.set(false);
      }
   }

   async deletePortal(): Promise<void> {
      const portalName = this.deleteCandidate();
      if (portalName && !this.deleting()) {
         this.deleting.set(true);
         try {
            await this.api.delete(portalName);
            this.deleteCandidate.set(null);
            await this.bootstrap();
            this.toast.success(this.text('control.portals.delete_success'));
         } catch (error) {
            this.deleteCandidate.set(null);
            this.errorKey.set(
               error instanceof HttpErrorResponse && error.status === 409
                  ? 'control.portals.delete_conflict'
                  : 'error.unexpected'
            );
         } finally {
            this.deleting.set(false);
         }
      }
   }

   async uploadLogo(event: Event): Promise<void> {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (file) {
         if (!isSupportedImageAssetMetadata(file.name, file.type)) {
            this.toast.error(this.text('control.portals.logo_svg_error'));
            (event.target as HTMLInputElement).value = '';
         } else {
            const portalName =
               this.form.controls.portalName.value || 'temp-upload';

            this.revokeLogoObjectUrl();
            this.logoObjectUrl = URL.createObjectURL(file);
            this.logoPreviewUrl.set(this.logoObjectUrl);
            this.uploadingLogo.set(true);
            try {
               const result = await this.api.uploadLogo(portalName, file);
               this.form.controls.logoKey.setValue(result.key);
               this.revokeLogoObjectUrl();
               this.logoPreviewUrl.set(this.api.assetUrl(result.key));
               this.toast.success(this.text('control.portals.logo_success'));
               if (this.isEditMode()) {
                  await this.bootstrap();
               }
            } catch {
               this.errorKey.set('error.unexpected');
               this.toast.error(this.text('control.portals.logo_failed'));
            } finally {
               this.uploadingLogo.set(false);
            }
         }
      }
   }

   async uploadFavicon(event: Event): Promise<void> {
      const input = event.target as HTMLInputElement;
      const file = input.files?.[0];
      if (file) {
         if (!isSupportedImageAssetMetadata(file.name, file.type)) {
            this.toast.error(this.text('control.portals.favicon_format_error'));
            input.value = '';
         } else {
            const portalName =
               this.form.controls.portalName.value || 'temp-upload';
            this.revokeFaviconObjectUrl();
            this.faviconObjectUrl = URL.createObjectURL(file);
            this.faviconPreviewUrl.set(this.faviconObjectUrl);
            this.uploadingFavicon.set(true);
            try {
               const result = await this.api.uploadFavicon(portalName, file);
               this.form.controls.faviconKey.setValue(result.key);
               this.revokeFaviconObjectUrl();
               this.faviconPreviewUrl.set(this.api.assetUrl(result.key));
               this.toast.success(this.text('control.portals.favicon_success'));
            } catch {
               this.errorKey.set('error.unexpected');
               this.toast.error(this.text('control.portals.favicon_failed'));
            } finally {
               this.uploadingFavicon.set(false);
               input.value = '';
            }
         }
      }
   }

   private async bootstrap(): Promise<void> {
      try {
         const { portals, authenticationWidgets } = await this.api.load();
         this.availableAuthWidgets.set(authenticationWidgets);
         this.portals.set(portals);
         await this.resolveMode(portals);
      } catch {
         this.portals.set([]);
         this.errorKey.set('control.portals.load_failed');
         if (this.route.snapshot.routeConfig?.path === 'portals/new')
            this.startCreate();
         else this.mode.set('list');
      }
   }

   private async resolveMode(portals: PortalItem[]): Promise<void> {
      const portalName = this.route.snapshot.paramMap.get('portalName');
      const createRoute =
         this.route.snapshot.routeConfig?.path === 'portals/new';
      if (createRoute) this.startCreate();
      else if (portalName) this.startEdit(portalName);
      else if (!portals.length)
         await this.router.navigate(['/services/portals/new']);
      else this.mode.set('list');
   }

   private startCreate(): void {
      this.revokeLogoObjectUrl();
      this.mode.set('create');
      this.formState.resetForCreate();
      this.themes.set(this.defaultThemes());
      this.defaultTheme.set('default');
      this.form.controls.portalName.enable();
      this.logoPreviewUrl.set(null);
      this.revokeFaviconObjectUrl();
      this.faviconPreviewUrl.set(null);
   }

   private startEdit(portalName: string): void {
      const portal = this.portals().find(
         item => item.portalName === portalName
      );
      if (!portal) {
         this.errorKey.set('control.portals.not_found');
         this.mode.set('list');
      } else {
         const brand = portal.branding ?? {};
         const legacyThemeNames = brand.supportedThemes?.length
            ? brand.supportedThemes
            : ['default'];
         const themes = brand.themes?.length
            ? brand.themes
            : legacyThemeNames.map((name, index) => ({
                 name,
                 tokens:
                    index === 0
                       ? { ...DEFAULT_THEME_TOKENS, ...brand.themeTokens }
                       : {}
              }));
         this.mode.set('edit');
         this.formState.load(portal);
         this.themes.set(themes);
         this.defaultTheme.set(
            brand.defaultTheme ?? themes[0]?.name ?? 'default'
         );
         if (this.portalSelection.selectedPortalName() !== portal.portalName) {
            this.portalSelection.select(portal.portalName);
         }

         const logoKey = brand.assetKeys?.['logo'];
         const rawUrl = logoKey || brand.logoUrls?.['sidebar'];
         this.logoPreviewUrl.set(this.api.assetUrl(rawUrl ?? null));
         const faviconKey = brand.favicon ?? brand.assetKeys?.['favicon'];
         this.faviconPreviewUrl.set(this.api.assetUrl(faviconKey ?? null));
      }
   }

   private defaultThemes(): PortalThemeDefinition[] {
      return [{ name: 'default', tokens: { ...DEFAULT_THEME_TOKENS } }];
   }

   private revokeLogoObjectUrl(): void {
      if (this.logoObjectUrl) {
         URL.revokeObjectURL(this.logoObjectUrl);
         this.logoObjectUrl = null;
      }
   }

   private revokeFaviconObjectUrl(): void {
      if (this.faviconObjectUrl) {
         URL.revokeObjectURL(this.faviconObjectUrl);
         this.faviconObjectUrl = null;
      }
   }
}
