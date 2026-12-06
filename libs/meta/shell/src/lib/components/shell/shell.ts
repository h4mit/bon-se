import { PortalRealtime } from '../../realtime/portal-realtime.service';
import type { MenuGroup } from '../../types/shell.types';
import {
   Component,
   computed,
   effect,
   inject,
   untracked,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import { TeyfBottomNavigation } from '@teyf/angular/bottom-navigation';
import type { BottomNavigationItem } from '@teyf/design-system/banking/bottom-navigation';
import {
   configureTeyfComponents,
   type TeyfLottiePlayer
} from '@teyf/design-system/configure';
import {
   RouterLink,
   RouterLinkActive,
   RouterOutlet,
   Router,
   NavigationEnd
} from '@angular/router';
import {
   AppSettingsService,
   AssetUrlPipe,
   LocalizationService,
   RuntimeConfigService,
   metabaseApiUrl,
   isImageAsset,
   isSupportedLocale
} from '@metabase-workspace/meta/core';
import {
   ActionBarBadges,
   WidgetArtifactLoaderService
} from '@metabase-workspace/meta/portal-runtime';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, filter, map, of, switchMap } from 'rxjs';
import {
   PortalMenuService,
   ServiceCategoryService
} from '@metabase-workspace/control/client';
import { OverlayModule } from '@angular/cdk/overlay';
import { PortalSessionTriggers } from '../../portal-auth/services/portal-session-triggers.service';
import { PortalBiometricSettingsIntents } from '../../portal-auth/services/portal-biometric-settings-intents.service';
import { PortalWidgetStorageIntents } from '../../widget-storage/services/portal-widget-storage-intents.service';
import { mobileNavIcon } from './mobile-nav-icon';

@Component({
   selector: 'lib-shell',
   imports: [
      RouterLink,
      RouterLinkActive,
      RouterOutlet,
      AssetUrlPipe,
      OverlayModule,
      TeyfBottomNavigation
   ],
   templateUrl: './shell.html',
   providers: [
      PortalBiometricSettingsIntents,
      PortalWidgetStorageIntents,
      PortalRealtime
   ],
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './shell.scss'
})
export class Shell {
   private readonly runtime = inject(RuntimeConfigService);
   private readonly settings = inject(AppSettingsService);

   readonly i18n = inject(LocalizationService);
   readonly portalMenu = inject(PortalMenuService);
   readonly serviceCategoryService = inject(ServiceCategoryService);
   readonly widgetArtifactLoader = inject(WidgetArtifactLoaderService);
   private readonly router = inject(Router);
   readonly isImageAsset = isImageAsset;

   readonly runtimeKey = computed(
      () =>
         `${this.runtime.config().locale}:${this.runtime.config().tenantId}:${this.runtime.channel()}`
   );

   readonly menuItems = toSignal(
      toObservable(this.runtimeKey).pipe(
         switchMap(() =>
            this.portalMenu.listVisible().pipe(catchError(() => of([])))
         )
      ),
      { initialValue: [] }
   );

   readonly serviceCategories = toSignal(
      toObservable(this.runtimeKey).pipe(
         switchMap(() =>
            this.serviceCategoryService
               .listVisible()
               .pipe(catchError(() => of([])))
         )
      ),
      { initialValue: [] }
   );

   readonly menuGroups = computed<MenuGroup[]>(() => {
      const categories = this.serviceCategories();
      const groups = new Map<string, MenuGroup>();

      this.menuItems().forEach(item => {
         const category = item.category || 'pages';
         const existing = groups.get(category);
         if (existing) {
            existing.items.push(item);
         } else {
            const label =
               category === 'pages'
                  ? this.i18n.t('shell.service-menu.pages') || 'Pages'
                  : categories.find(cat => cat.key === category)?.label ||
                    category;
            groups.set(category, { category, label, items: [item] });
         }
      });

      return [...groups.values()];
   });

   readonly flatSortedServices = computed(() => {
      const items = [...this.menuItems()];
      items.sort((a, b) => (a.order || 0) - (b.order || 0));
      return items;
   });

   readonly tenantId = computed(() => this.runtime.config().tenantId);
   readonly homeRoute = computed(() => {
      const services = this.flatSortedServices();
      return services.length > 0
         ? services[0].route
         : this.runtime.portalRoute('dashboard');
   });

   readonly currentRoute = toSignal(
      this.router.events.pipe(
         filter(event => event instanceof NavigationEnd),
         map(() => routePath(this.router.url))
      ),
      { initialValue: routePath(this.router.url) }
   );

   readonly isDashboard = computed(() => {
      const url = this.currentRoute() || '';
      return url === this.homeRoute();
   });

   /**
    * The persistent mobile navigation belongs only to routes explicitly
    * published in the portal menu. A page reached from a widget flow must not
    * retain shell navigation over its content.
    */
   readonly isCurrentRouteInMenu = computed(() => {
      const currentRoute = this.currentRoute() || '';
      return this.menuItems().some(item => item.route === currentRoute);
   });

   readonly currentMobileNavId = computed(
      () =>
         this.flatSortedServices().find(
            item => item.route === this.currentRoute()
         )?.key ?? ''
   );

   readonly mobileNavItems = computed<BottomNavigationItem[]>(() => {
      const home = this.homeRoute();
      const allServices = this.flatSortedServices();

      const dashboardService = allServices.find(item => item.route === home);

      const otherServices = allServices
         .filter(item => item.route && item.route !== home)
         .slice(0, 4);

      const mapServiceToNav = (item: (typeof allServices)[number]) => {
         return {
            id: item.key,
            ...mobileNavIcon(item),
            label: item.label
         };
      };

      const navItems = otherServices.map(mapServiceToNav);

      if (dashboardService) {
         const homeNav = mapServiceToNav(dashboardService);
         const middleIndex = Math.round(navItems.length / 2);
         navItems.splice(middleIndex, 0, homeNav);
      }

      return navItems;
   });

   onMobileNavChange(event: Event): void {
      const detail = (event as CustomEvent<{ id?: string }>).detail;
      const id = detail?.id;
      const target = id
         ? this.flatSortedServices().find(item => item.key === id)
         : undefined;
      if (target && target.route !== this.destinationRoute()) {
         void this.router.navigateByUrl(target.route);
      }
   }

   /**
    * Where the router is heading: the pending navigation's URL while one
    * runs (`router.url` still shows the previous page until it ends), so a
    * quick tap back to that page is not mistaken for the current route.
    */
   private destinationRoute(): string {
      const navigation = this.router.currentNavigation();
      return routePath(
         navigation
            ? this.router.serializeUrl(
                 navigation.finalUrl ?? navigation.extractedUrl
              )
            : this.router.url
      );
   }

   private readonly portalBrandName = computed(() => {
      const { branding } = this.runtime.config();
      return branding?.displayName?.trim() || branding?.shortName?.trim();
   });
   readonly brandName = computed(
      () => this.portalBrandName() || this.i18n.t('shell.brand.name')
   );
   readonly brandLogo = computed(() => {
      const url = this.runtime.config().branding?.logoUrls?.['sidebar'];
      if (!url) {
         return this.portalBrandName() ? '' : '/icons/bon3-logo.svg';
      }
      if (url.startsWith('data:')) return url;
      if (url.startsWith('http://') || url.startsWith('https://')) return url;
      if (url.startsWith('/api/')) {
         return metabaseApiUrl(url.substring(4));
      }
      return metabaseApiUrl(url);
   });
   readonly brandInitial = computed(() =>
      (this.brandName().trim()[0] || 'M').toUpperCase()
   );
   readonly brandSlogan = computed(
      () =>
         this.runtime.config().branding?.slogan ||
         (this.portalBrandName()
            ? this.tenantId()
            : this.i18n.t('shell.topbar.subtitle'))
   );
   readonly isDark = computed(() => this.settings.settings().theme === 'dark');
   readonly isPreview = computed(() => {
      return (
         typeof window !== 'undefined' &&
         new URLSearchParams(window.location.search).has('preview')
      );
   });

   readonly supportedThemes = computed(
      () =>
         this.runtime.config().branding?.themes?.map(theme => theme.name) ??
         this.runtime.config().branding?.supportedThemes ??
         []
   );
   readonly supportedLanguages = computed(
      () => this.runtime.config().supportedLanguages ?? []
   );

   readonly currentLang = computed(() => this.runtime.config().locale);

   readonly settingsDropdownOpen = signal(false);
   readonly teyfLoaded = signal(true);

   constructor() {
      configureTeyfComponents({
         lottie: loadLottiePlayer
      });
      // Reload the session when a widget reports a change or the tab returns.
      inject(PortalSessionTriggers);
      // Widgets may set action-bar badges before any page header renders.
      inject(ActionBarBadges);
      if (this.runtime.featureEnabled('communications')) inject(PortalRealtime);
      inject(PortalBiometricSettingsIntents).start();
      inject(PortalWidgetStorageIntents).start();

      effect(() => {
         const items = this.menuItems();
         untracked(() => {
            const likelyNextWidgets = [...items]
               .sort((a, b) => (a.order || 0) - (b.order || 0))
               .slice(0, 4);
            const urls = likelyNextWidgets
               .map(item => item.widgetBuildUrl ?? '')
               .filter(Boolean);
            this.widgetArtifactLoader.preload(urls);
            this.registerWidgetTags(items);
         });
      });
   }

   toggleDropdown(): void {
      this.settingsDropdownOpen.update((v: boolean) => !v);
   }

   setTheme(theme: string): void {
      this.settings.setTheme(theme);
      this.settingsDropdownOpen.set(false);
   }

   setLang(lang: string): void {
      if (isSupportedLocale(lang)) {
         this.settings.setLocale(lang);
         this.settingsDropdownOpen.set(false);
      }
   }

   private registerWidgetTags(
      items: { widgetId: string; widgetElementTag?: string }[]
   ): void {
      if (typeof window !== 'undefined') {
         const root = window as unknown as {
            MetaBaseWidgets?: {
               widgets?: Record<string, string>;
               brand?: unknown;
            };
         };
         root.MetaBaseWidgets = root.MetaBaseWidgets ?? {};
         root.MetaBaseWidgets.brand = this.runtime.config().branding ?? {};
         root.MetaBaseWidgets.widgets = root.MetaBaseWidgets.widgets ?? {};
         const widgets = root.MetaBaseWidgets.widgets;
         items.forEach(item => {
            if (item.widgetId && item.widgetElementTag) {
               widgets[item.widgetId] = item.widgetElementTag;
               widgets[this.norm(item.widgetId)] = item.widgetElementTag;
            }
         });
      }
   }

   private norm(value: string): string {
      return value
         .trim()
         .toLowerCase()
         .replace(/[._\s]+/g, '-');
   }
}

function routePath(url: string): string {
   return url.split(/[?#]/, 1)[0];
}

async function loadLottiePlayer(): Promise<TeyfLottiePlayer> {
   const module =
      // @ts-expect-error lottie-web does not publish declarations for its ESM build.
      await import('lottie-web/build/player/esm/lottie_light.min.js');
   return module.default as TeyfLottiePlayer;
}
