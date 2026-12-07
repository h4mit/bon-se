import type { PageItem } from '../../types/page-catalog.types';
import { HttpClient } from '@angular/common/http';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import {
   Component,
   computed,
   effect,
   untracked,
   inject,
   signal,
   type WritableSignal,
   ChangeDetectionStrategy
} from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { OverlayModule, CdkOverlayOrigin } from '@angular/cdk/overlay';
import { LocalizationService, AssetUrlPipe } from '@bon3/core';
import { catchError, defer, firstValueFrom, from, map, of } from 'rxjs';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import {
   ADMIN_CONTROL_API_BASE,
   csrfWriteOptions,
   portalOrigin
} from '@bon3/control-client';
import { ControlAuthService } from '../../../auth/services/control-auth.service';
import { PageLayoutBuilderApi } from '../../../page-layout-builder/services/page-layout-builder.api';
import { isImageAsset } from '@bon3/core';
import { WidgetRelease } from '../../../page-layout-builder/types/page-layout-builder.types';
import { BackdropClickDirective } from '@bon3/ui';
import { PageIconLottiePreview } from '../../../page-layout-builder/components/page-icon-lottie-preview/page-icon-lottie-preview';
import { pageCatalogActionErrorKey } from './page-catalog.errors';

@Component({
   selector: 'mcp-page-catalog',
   imports: [
      BackdropClickDirective,
      RouterLink,
      OverlayModule,
      AssetUrlPipe,
      PageIconLottiePreview
   ],
   templateUrl: './page-catalog.html',
   styleUrls: ['./page-catalog.scss', './page-catalog.preview.scss'],
   changeDetection: ChangeDetectionStrategy.OnPush,
   host: {
      '(document:keydown.escape)': 'closePreview()'
   }
})
export class PageCatalog {
   private readonly http = inject(HttpClient);
   private readonly i18n = inject(LocalizationService);
   private readonly sanitizer = inject(DomSanitizer);
   private readonly apiBase = inject(ADMIN_CONTROL_API_BASE);
   private readonly portalSelection = inject(ControlPortalSelectionService);
   private readonly layoutApi = inject(PageLayoutBuilderApi);
   readonly auth = inject(ControlAuthService);
   readonly portalName = this.portalSelection.selectedPortalName;
   readonly portal = computed(() => this.portalSelection.selectedPortal());
   private readonly pageResource = rxResource({
      params: () => this.portalName() || undefined,
      stream: ({ params }) =>
         this.http
            .get<PageItem[] | { data?: PageItem[] }>(
               `${this.apiBase}/page-layout/portal/${encodeURIComponent(params)}/pages`,
               { withCredentials: true }
            )
            .pipe(
               map(response =>
                  Array.isArray(response) ? response : (response.data ?? [])
               )
            ),
      defaultValue: [] as PageItem[]
   });
   readonly pages = computed(() =>
      this.pageResource.hasValue() ? this.pageResource.value() : []
   );
   readonly widgets = toSignal(
      defer(() => from(this.layoutApi.widgets())).pipe(
         catchError(() => of([]))
      ),
      { initialValue: [] as WidgetRelease[] }
   );
   readonly previewPage = signal<PageItem | null>(null);
   readonly pageToDelete = signal<PageItem | null>(null);
   /** Portal-domain preview URL carrying a short-lived preview token. */
   readonly previewHref = signal<string | null>(null);
   readonly previewUrl = computed<SafeResourceUrl | null>(() => {
      const href = this.previewHref();
      return href ? this.sanitizer.bypassSecurityTrustResourceUrl(href) : null;
   });
   readonly loading = this.pageResource.isLoading;
   readonly busyPage = signal<string | null>(null);
   private readonly actionError = signal<string | null>(null);
   readonly errorKey = computed(
      () =>
         this.actionError() ??
         (this.pageResource.error() ? 'error.unexpected' : null)
   );
   readonly isImageAsset = isImageAsset;
   readonly query = signal('');
   readonly statusFilter = signal('all');
   readonly statusDropdownOpen = signal(false);
   readonly triggerWidth = signal<number>(0);

   toggleDropdown(
      dropdownState: WritableSignal<boolean>,
      trigger: CdkOverlayOrigin
   ): void {
      dropdownState.set(!dropdownState());
      if (dropdownState()) {
         this.triggerWidth.set(
            trigger.elementRef.nativeElement.getBoundingClientRect().width
         );
      }
   }
   readonly filteredPages = computed(() => {
      const query = this.query().trim().toLowerCase();
      const status = this.statusFilter();
      return this.pages().filter(page => {
         const matchesStatus = status === 'all' || page.status === status;
         const matchesQuery =
            !query ||
            [
               page.pageName,
               page.path,
               page.labelFa,
               page.labelEn,
               page.category
            ]
               .join(' ')
               .toLowerCase()
               .includes(query);
         return matchesStatus && matchesQuery;
      });
   });
   readonly publishedCount = computed(
      () => this.pages().filter(page => page.status === 'published').length
   );
   readonly menuCount = computed(
      () => this.pages().filter(page => page.showInMenu).length
   );

   constructor() {
      effect(() => {
         this.portalName();
         untracked(() => {
            this.closePreview();
            this.actionError.set(null);
         });
      });
   }
   text(key: string): string {
      return this.i18n.t(key);
   }

   load(): void {
      this.actionError.set(null);
      this.pageResource.reload();
   }

   confirmDelete(page: PageItem): void {
      if (page.pageName !== 'dashboard') {
         this.pageToDelete.set(page);
      }
   }

   cancelDelete(): void {
      this.pageToDelete.set(null);
   }

   async executeDelete(): Promise<void> {
      const page = this.pageToDelete();
      if (page) {
         this.cancelDelete();
         await this.runAction(page, () =>
            firstValueFrom(
               this.http.delete(
                  `${this.apiBase}/page-layout/portal/${this.portalName()}/pages/${encodeURIComponent(page.pageName)}`,
                  {
                     ...csrfWriteOptions(),
                     params: { draftRevision: page.draftRevision }
                  }
               )
            )
         );
      }
   }

   async toggle(page: PageItem): Promise<void> {
      if (page.status !== 'draft') {
         const active = page.status === 'published';
         await this.runAction(page, () =>
            firstValueFrom(
               this.http.patch(
                  `${this.apiBase}/page-layout/portal/${this.portalName()}/pages/${encodeURIComponent(page.pageName)}/active`,
                  { isActive: !active, draftRevision: page.draftRevision },
                  csrfWriteOptions()
               )
            )
         );
      }
   }

   async toggleMenu(page: PageItem): Promise<void> {
      await this.runAction(page, () =>
         firstValueFrom(
            this.http.patch(
               `${this.apiBase}/page-layout/portal/${this.portalName()}/pages/${encodeURIComponent(page.pageName)}/visibility`,
               {
                  showInMenu: !page.showInMenu,
                  draftRevision: page.draftRevision
               },
               csrfWriteOptions()
            )
         )
      );
   }

   /**
    * The portal runs on its own domain, where the admin session cookie does
    * not exist, so the draft is authorized with a short-lived token from the
    * admin API instead.
    */
   preview(page: PageItem, previewToken?: string): string | null {
      const origin = portalOrigin(this.portal()?.domains);
      if (!origin) return null;
      const locale = this.portal()?.defaultLang || 'fa';
      const cleanPath = (page.path || page.pageName).replace(/^\/+/, '');
      const query = new URLSearchParams({ preview: 'true' });
      if (previewToken) query.set('previewToken', previewToken);
      const route = `/${this.portalName()}/${locale}/${cleanPath}?${query}`;
      return `${origin}${route}`;
   }

   async openPreview(page: PageItem): Promise<void> {
      this.previewHref.set(null);
      if (!portalOrigin(this.portal()?.domains)) {
         this.actionError.set('control.pages.preview_no_domain');
      } else {
         this.previewPage.set(page);
         try {
            const response = await firstValueFrom(
               this.http.post<{ token: string } | { data?: { token: string } }>(
                  `${this.apiBase}/page-layout/portal/${this.portalName()}/pages/${encodeURIComponent(page.pageName)}/preview-token`,
                  {},
                  csrfWriteOptions()
               )
            );
            const token =
               'token' in response ? response.token : response.data?.token;
            if (this.previewPage() === page) {
               this.previewHref.set(this.preview(page, token));
            }
         } catch {
            if (this.previewPage() === page) {
               this.previewPage.set(null);
               this.actionError.set('error.unexpected');
            }
         }
      }
   }

   widgetLabel(widgetId: string): string {
      const release = this.widgets().find(item => item.widgetId === widgetId);
      return release?.displayName || widgetId;
   }

   closePreview(): void {
      this.previewPage.set(null);
      this.previewHref.set(null);
   }

   editRoute(page: PageItem): string {
      return `/services/layouts/${encodeURIComponent(page.pageName)}`;
   }

   accessSummary(page: PageItem): string {
      const count =
         (page.visibleRoles?.length ?? 0) +
         (page.visibleUsers?.length ?? 0) +
         (page.requiredPermissions?.length ?? 0);
      return count
         ? this.text('control.pages.restricted')
         : this.text('control.pages.public');
   }

   private async runAction(
      page: PageItem,
      action: () => Promise<unknown>
   ): Promise<void> {
      this.busyPage.set(page.pageName);
      this.actionError.set(null);
      try {
         await action();
         this.load();
      } catch (error: unknown) {
         const errorKey = pageCatalogActionErrorKey(error);
         this.actionError.set(errorKey);
         if (errorKey === 'control.pages.error.changed')
            this.pageResource.reload();
      } finally {
         this.busyPage.set(null);
      }
   }
}
