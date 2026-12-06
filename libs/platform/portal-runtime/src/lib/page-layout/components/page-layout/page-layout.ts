import { ScrollDetectorDirective } from '../../directives/scroll-detector.directive';
import type { LoadedPage } from '../../types/page-layout.types';
import {
   Component,
   computed,
   inject,
   input,
   output,
   effect,
   linkedSignal,
   ChangeDetectionStrategy
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import {
   AppSettingsService,
   LocalizationService,
   RuntimeConfigService,
   LayoutRegistryService,
   LayoutPlugin,
   AssetUrlPipe,
   isImageAsset
} from '@bon3/core';
import {
   Bon3PageNode,
   Bon3PageService,
   ServiceCategoryService,
   VisibleServiceItem
} from '@bon3/control-client';

import { LayoutSlot } from '@bon3/portal-runtime/layout-slot';
import { PageUnavailable } from '../../../page-unavailable/page-unavailable';
import { WidgetForbidden } from '../../../widget-forbidden/widget-forbidden';
import { normalizeCssPadding } from '../../utils/css-padding';
import { Bon3MenuItem } from '@bon3/design-system/angular/menu-item';
import { Bon3Icon } from '@bon3/design-system/angular/icon';
import { PageActionBar } from '../page-action-bar/page-action-bar';

function isPreviewRequest(): boolean {
   return (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('preview') === 'true'
   );
}

@Component({
   selector: 'lib-page-layout',
   imports: [
      LayoutSlot,
      PageActionBar,
      Bon3MenuItem,
      Bon3Icon,
      PageUnavailable,
      WidgetForbidden,
      RouterLink,
      AssetUrlPipe,
      ScrollDetectorDirective
   ],
   templateUrl: './page-layout.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrls: ['./page-layout.scss', './page-layout-dashboard.scss']
})
export class PageLayout {
   protected readonly i18n = inject(LocalizationService);
   private readonly registry = inject(LayoutRegistryService);
   private readonly pages = inject(Bon3PageService);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly serviceCategory = inject(ServiceCategoryService);
   private readonly doc = inject(DOCUMENT);
   private readonly settings = inject(AppSettingsService);

   constructor() {
      effect(() => {
         const bgColor = this.backgroundColor();
         if (bgColor) {
            this.doc.documentElement.style.setProperty('--page-bg', bgColor);
         } else {
            this.doc.documentElement.style.removeProperty('--page-bg');
         }
      });
   }

   readonly pageId = input.required<string>();
   /**
    * Standalone flow pages are owned by their widget. The shell passes this
    * only for pages that are not published in the portal menu.
    */
   readonly fullBleed = input(false);
   readonly exitOnUnavailable = input(false);
   readonly unavailableRetry = output<void>();
   readonly pageKey = computed(
      () =>
         `${this.runtime.config().locale}:${this.runtime.config().tenantId}:${this.pageId()}`
   );
   readonly runtimeKey = computed(
      () =>
         `${this.runtime.config().locale}:${this.runtime.config().tenantId}:${this.runtime.channel()}`
   );
   readonly isImageAsset = isImageAsset;
   /**
    * The BFF filters a page by the viewer, so a sign-in or KYC upgrade loads
    * it again; switching page or viewer cancels the previous request.
    */
   private readonly pageResource = rxResource({
      params: () => ({
         pageId: this.pageId(),
         key: this.pageKey(),
         viewer: this.runtime.viewer()
      }),
      stream: ({ params }) =>
         this.pages.rendered(params.pageId, isPreviewRequest()).pipe(
            map(page => ({ page, viewer: params.viewer })),
            catchError(() => of({ page: null, viewer: params.viewer }))
         )
   });
   readonly loading = this.pageResource.isLoading;

   reload(): void {
      this.pageResource.reload();
   }

   retryUnavailable(): void {
      if (this.exitOnUnavailable()) {
         this.unavailableRetry.emit();
      } else {
         this.reload();
      }
   }
   /** The last loaded page, kept while the next one loads (no blank flash). */
   private readonly loaded = linkedSignal<
      LoadedPage | undefined,
      LoadedPage | null
   >({
      source: () =>
         this.pageResource.hasValue() ? this.pageResource.value() : undefined,
      computation: (next, previous) => next ?? previous?.value ?? null
   });
   readonly page = computed(() => this.loaded()?.page ?? null);
   /**
    * Tracks rendered sections. It includes the viewer the shown page was built
    * for, so widgets are remounted (not reused with state from the previous
    * user or KYC level) exactly when that viewer's page arrives.
    */
   readonly renderKey = computed(
      () => `${this.runtimeKey()}:${this.loaded()?.viewer ?? ''}`
   );

   /**
    * The service catalog is fetched only when a section really needs it:
    * action rails, category hubs, or widgets without an inline build URL.
    */
   private readonly needsServices = computed(() =>
      this.sections().some(
         section =>
            section.type === 'actions' ||
            (section.type === 'widgets' &&
               (section.items ?? []).some(
                  item =>
                     item.type === 'category' ||
                     (!!item.widgetId && !item.widgetBuildUrl) ||
                     !item.widgetElementTag
               ))
      )
   );

   private readonly serviceCategoriesResource = rxResource({
      params: () => ({
         key: `${this.runtimeKey()}:${this.runtime.viewer()}`,
         needed: this.needsServices()
      }),
      stream: ({ params }) =>
         params.needed
            ? this.serviceCategory.listVisible().pipe(catchError(() => of([])))
            : of([])
   });

   readonly serviceCategories = computed(
      () => this.serviceCategoriesResource.value() ?? []
   );

   readonly serviceItems = computed(() => {
      const items: VisibleServiceItem[] = [];
      for (const cat of this.serviceCategories()) {
         items.push(...cat.services);
      }
      return items;
   });
   readonly schema = computed(() => this.page()?.schema ?? null);
   /**
    * Page colours are authored for the light mode; dark mode keeps the shell
    * background so the page and the area behind the bottom navigation match.
    */
   readonly backgroundColor = computed(() =>
      this.settings.resolvedThemeMode() === 'dark'
         ? null
         : this.schema()?.backgroundColor || null
   );
   /**
    * Schema padding is admin-authored: accept unitless numbers ("16" -> 16px)
    * and drop invalid values so a previous page's inline padding can't linger.
    */
   readonly pagePadding = computed(() =>
      normalizeCssPadding(this.schema()?.padding)
   );
   readonly isFullBleed = computed(
      () => this.fullBleed() || !!this.schema()?.fullBleed
   );
   readonly sections = computed<Bon3PageNode[]>(
      () => this.schema()?.sections ?? []
   );
   readonly hasNoWidgets = computed(() => {
      const sections = this.sections();
      for (const section of sections) {
         if (section.type === 'widgets') {
            const hasWidget = section.items?.some(
               item => item.type !== 'category'
            );
            if (hasWidget) return false;
         }
      }
      return true;
   });
   /** A page that is just one widget: its loading spinner fills the viewport. */
   readonly isSingleWidgetPage = computed(() => {
      const sections = this.sections();
      if (!sections.length || sections.some(s => s.type !== 'widgets'))
         return false;
      const items = sections.flatMap(s => s.items ?? []);
      return items.length === 1 && items[0].type !== 'category';
   });
   readonly hasBon3Page = computed(() => this.page() !== null);
   readonly showKycPrompt = computed(() => {
      const kyc = this.page()?.kyc;
      return kyc?.enabled === true && kyc.verified === false;
   });
   readonly kycRoute = computed(() => this.runtime.portalRoute('ekyc'));
   readonly locale = computed(() => this.runtime.config().locale);
   readonly direction = computed(() =>
      this.locale() === 'fa' ? 'rtl' : 'ltr'
   );

   serviceFor(node: Bon3PageNode): VisibleServiceItem | null {
      return (
         this.serviceItems().find(item => item.key === node.serviceKey) ?? null
      );
   }

   serviceCategoryFor(node: Bon3PageNode) {
      if (!node.categoryKey) return null;
      return (
         this.serviceCategories().find(item => item.key === node.categoryKey) ??
         null
      );
   }

   widgetServiceFor(node: Bon3PageNode): VisibleServiceItem | null {
      if (!node.widgetId) return null;
      return (
         this.serviceItems().find(item => item.widgetId === node.widgetId) ??
         null
      );
   }

   widgetBuildUrlFor(node: Bon3PageNode): string | null {
      return (
         node.widgetBuildUrl ??
         this.widgetServiceFor(node)?.widgetBuildUrl ??
         null
      );
   }

   widgetElementTagFor(node: Bon3PageNode): string | null {
      return (
         node.widgetElementTag ??
         this.widgetServiceFor(node)?.widgetElementTag ??
         null
      );
   }

   widgetIntegrityFor(node: Bon3PageNode): string | null {
      return (
         node.widgetIntegrity ??
         this.widgetServiceFor(node)?.widgetIntegrity ??
         null
      );
   }

   widgetConfigFor(node: Bon3PageNode): Record<string, unknown> | null {
      return node.widgetConfig ?? null;
   }

   widgetResolutionPendingFor(node: Bon3PageNode): boolean {
      return (
         !!node.widgetId &&
         (!node.widgetBuildUrl || !node.widgetElementTag) &&
         this.serviceCategoriesResource.isLoading()
      );
   }

   pluginFor(node: Bon3PageNode): LayoutPlugin | null {
      return node.slotId
         ? this.registry.pluginForSlot(this.pageId(), node.slotId)
         : null;
   }

   text(key?: string): string {
      return key ? this.i18n.t(key) : '';
   }

   scrollGrid(grid: HTMLElement, direction: number) {
      const scrollAmount = grid.clientWidth * 0.7 * direction;
      grid.scrollBy({ left: scrollAmount, behavior: 'smooth' });
   }
}
