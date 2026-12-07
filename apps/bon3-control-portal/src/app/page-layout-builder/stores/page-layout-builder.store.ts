import {
   Injectable,
   computed,
   effect,
   inject,
   signal,
   untracked
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { isSupportedImageAssetMetadata } from '@bon3/control-validators';
import {
   ADMIN_CONTROL_API_BASE,
   AdminControlService,
   ServiceCategoryDto
} from '@bon3/control-client';
import {
   LocalizationService,
   resolveApiErrorMessage,
   RuntimeConfigService,
   ToastService
} from '@bon3/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ControlPortalSelectionService } from '../../services/control-portal-selection.service';
import { PageLayoutBuilderApi } from '../services/page-layout-builder.api';
import { blankLayout } from '../utils/page-layout-builder.defaults';
import { isDotLottieFile } from '../utils/page-layout-builder.files';
import {
   createPageLayoutForm,
   pageLayoutMeta
} from '../utils/page-layout-builder.form';
import {
   buildLayoutPatch,
   createPageSchema,
   resolvePreviewUrl
} from '../utils/page-layout-builder.logic';
import {
   PageLayout,
   PageCatalogItem,
   PageSection,
   PortalCatalogItem,
   WidgetRelease
} from '../types/page-layout-builder.types';
import { PageDraftWriter } from './page-draft-writer';
import { apiErrorCode } from '@bon3/control-client';

@Injectable()
export class PageLayoutBuilderStore {
   private readonly api = inject(PageLayoutBuilderApi);
   private readonly route = inject(ActivatedRoute);
   private readonly portalSelection = inject(ControlPortalSelectionService);
   private readonly fb = inject(FormBuilder);
   private readonly i18n = inject(LocalizationService);
   private readonly toast = inject(ToastService);
   private readonly apiBase = inject(ADMIN_CONTROL_API_BASE);
   private readonly adminControl = inject(AdminControlService);
   private readonly runtime = inject(RuntimeConfigService);

   private readonly creatingPage = signal(false);
   readonly loading = computed(
      () => this.creatingPage() || this.layoutResource.isLoading()
   );
   readonly saving = signal(false);
   readonly errorKey = signal<string | null>(null);
   private readonly draft = new PageDraftWriter(this.api);
   readonly draftConflict = computed(() => this.errorKey() === 'page_changed');
   readonly draftWritable = computed(
      () => !!this.draft.revision() && !this.draftConflict() && !this.loading()
   );
   readonly showCreatePageModal = signal(false);
   readonly layout = signal<PageLayout>(blankLayout());
   readonly portals = signal<PortalCatalogItem[]>([]);
   readonly widgets = signal<WidgetRelease[]>([]);

   readonly settingsDrawerOpen = signal(false);
   readonly uploadingIcon = signal(false);
   readonly iconPreviewUrl = signal<string | null>(null);
   /** An icon whose preview failed would also fail in the portal, so it is not saved. */
   readonly iconPreviewFailed = signal(false);

   readonly uploadingBackground = signal(false);
   readonly backgroundPreviewUrl = signal<string | null>(null);

   readonly activeSection = signal('main-widgets');
   readonly form = createPageLayoutForm(this.fb);
   readonly iconPreviewType = toSignal(
      this.form.controls.iconType.valueChanges,
      {
         initialValue: this.form.controls.iconType.value
      }
   );

   readonly activePortalName = this.portalSelection.selectedPortalName;
   readonly activePortal = computed(() =>
      this.portals().find(p => p.portalName === this.activePortalName())
   );
   readonly activePortalLabel = computed(
      () =>
         this.portalSelection.selectedPortal()?.displayName ||
         this.activePortalName()
   );
   readonly hasActivePortal = computed(() => Boolean(this.activePortalName()));

   text(key: string): string {
      return this.i18n.t(key);
   }

   portalName(): string {
      return this.form.controls.portalName.value;
   }

   pageName(): string {
      return this.form.controls.pageName.value;
   }

   async bootstrap(): Promise<void> {
      const [portals, widgets] = await Promise.all([
         this.api.portals(),
         this.api.widgets()
      ]);
      this.portals.set(portals);
      this.widgets.set(widgets);
      this.portalSelection.setPortals(portals);

      const portalName = this.activePortalName();
      const pageName =
         this.route.snapshot.paramMap.get('pageName') ??
         this.form.controls.pageName.value;

      this.form.patchValue({ portalName, pageName });

      if (portalName) this.load();

      if (this.route.snapshot.queryParamMap.get('action') === 'create') {
         this.showCreatePageModal.set(true);
      }
   }

   /** Reloads the selected portal's page catalog (e.g. after a save). */
   loadPages(): void {
      this.pagesResource.reload();
   }

   /** The selected portal's pages; switching portal cancels the request. */
   private readonly pagesResource = rxResource({
      params: () => this.activePortalName() || undefined,
      stream: ({ params }) => this.api.pages(params),
      defaultValue: [] as PageCatalogItem[]
   });
   readonly pages = computed(() =>
      this.pagesResource.hasValue() ? this.pagesResource.value() : []
   );
   private readonly categoriesResource = rxResource({
      params: () => this.activePortalName() || undefined,
      stream: ({ params }) => this.adminControl.listServiceCategories(params),
      defaultValue: [] as ServiceCategoryDto[]
   });
   readonly categories = computed(() =>
      this.categoriesResource.hasValue() ? this.categoriesResource.value() : []
   );

   private readonly requestedLayout = signal<
      { portalName: string; pageName: string } | undefined
   >(undefined);
   private readonly layoutResource = rxResource({
      params: () =>
         this.requestedLayout()?.portalName === this.activePortalName()
            ? this.requestedLayout()
            : undefined,
      stream: ({ params }) =>
         this.api.layout(params.portalName, params.pageName)
   });

   constructor() {
      effect(() => {
         const layout = this.layoutResource.hasValue()
            ? this.layoutResource.value()
            : undefined;
         const error = this.layoutResource.error();
         untracked(() => {
            if (layout) {
               const { draftRevision, ...schema } = layout;
               this.draft.load(draftRevision);
               this.applyLayout(schema);
            }
            if (error) {
               // Never leave the previous page in the editor: saving it would
               // write that page's content to the one that failed to load.
               this.draft.load(null);
               this.applyLayout(blankLayout());
               this.errorKey.set('error.unexpected');
               this.toast.error(this.text('control.layouts.page_not_found'));
            }
         });
      });
   }

   load(): void {
      if (this.hasActivePortal()) {
         this.errorKey.set(null);
         this.draft.load(null);
         const portalName = this.portalName();
         const pageName = this.pageName();
         if (
            this.requestedLayout()?.portalName === portalName &&
            this.requestedLayout()?.pageName === pageName
         ) {
            this.layoutResource.reload();
         } else {
            this.requestedLayout.set({ portalName, pageName });
         }
      }
   }

   applyLayout(value: PageLayout): void {
      const state = buildLayoutPatch(
         value,
         this.form.controls.pageName.value,
         this.apiBase
      );
      this.layout.set(state.normalized);
      this.activeSection.set(state.activeSection);
      this.form.patchValue(state.patch);
      this.iconPreviewUrl.set(state.iconPreviewUrl);
      this.iconPreviewFailed.set(false);
      this.backgroundPreviewUrl.set(state.backgroundPreviewUrl);
   }

   updateSections(sections: PageSection[]): void {
      this.applyLayout({ ...this.layout(), sections });
   }

   async createPage(
      pageName: string,
      labelFa: string,
      path: string
   ): Promise<void> {
      if (!this.loading() && !this.saving() && pageName) {
         const trimmedPageName = pageName.trim();
         if (trimmedPageName) {
            const portalName = this.portalName();
            this.creatingPage.set(true);
            try {
               const exists = this.pages().some(
                  p => p.pageName === trimmedPageName
               );
               if (exists) {
                  this.toast.error(this.text('control.layouts.page_exists'));
               } else {
                  const schema = createPageSchema(
                     trimmedPageName,
                     labelFa,
                     path
                  );
                  await this.api.save(
                     portalName,
                     trimmedPageName,
                     schema,
                     null
                  );
                  if (portalName === this.activePortalName()) {
                     this.form.patchValue({ pageName: trimmedPageName });
                     this.load();
                     this.loadPages();
                     this.showCreatePageModal.set(false);
                     this.toast.success(
                        this.text('control.layouts.create_success')
                     );
                  }
               }
            } catch (err: unknown) {
               this.toast.error(
                  apiErrorCode(err) === 'page_changed'
                     ? this.text('control.layouts.page_exists')
                     : this.text('control.layouts.create_failed')
               );
            } finally {
               this.creatingPage.set(false);
            }
         }
      }
   }

   async uploadIcon(event: Event): Promise<void> {
      const input = event.target as HTMLInputElement;
      const file = input.files?.[0];
      if (file && !this.uploadingIcon()) {
         const isLottie = isDotLottieFile(file);
         if (
            !isLottie &&
            !isSupportedImageAssetMetadata(file.name, file.type)
         ) {
            this.toast.error(this.text('control.layouts.page_icon_file_error'));
            input.value = '';
         } else {
            const portalName = this.portalName();
            const pageName = this.pageName();
            if (portalName && pageName) {
               this.uploadingIcon.set(true);

               try {
                  const result = await this.api.uploadIcon(
                     portalName,
                     pageName,
                     file
                  );
                  this.form.controls.icon.setValue(result.key);
                  this.form.controls.iconType.setValue(
                     isLottie ? 'lottie' : 'static'
                  );
                  this.iconPreviewFailed.set(false);
                  this.iconPreviewUrl.set(
                     resolvePreviewUrl(result.key, this.apiBase)
                  );
                  this.toast.success(this.text('control.layouts.icon_success'));
               } catch {
                  this.toast.error(this.text('control.layouts.icon_failed'));
               } finally {
                  this.uploadingIcon.set(false);
                  input.value = '';
               }
            }
         }
      }
   }

   removeIcon(): void {
      if (!this.uploadingIcon()) {
         this.form.controls.icon.setValue('PAGE');
         this.form.controls.iconType.setValue('static');
         this.iconPreviewUrl.set(null);
         this.iconPreviewFailed.set(false);
      }
   }

   markIconPreviewFailed(): void {
      this.iconPreviewFailed.set(true);
   }

   private iconReady(): boolean {
      if (this.iconPreviewFailed()) {
         this.toast.error(this.text('control.layouts.icon_preview_failed'));
      }
      return !this.iconPreviewFailed();
   }

   async uploadAsset(event: Event): Promise<string | undefined> {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (file) {
         if (!isSupportedImageAssetMetadata(file.name, file.type)) {
            this.toast.error(this.text('control.layouts.icon_svg_error'));
            (event.target as HTMLInputElement).value = '';
         } else {
            const portalName = this.portalName();
            const pageName = this.pageName();
            if (portalName && pageName) {
               try {
                  const result = await this.api.uploadIcon(
                     portalName,
                     pageName,
                     file
                  );
                  return result.key;
               } catch {
                  this.toast.error(this.text('control.layouts.icon_failed'));
               }
            }
         }
      }
      return undefined;
   }

   async uploadBackground(event: Event): Promise<void> {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (file) {
         if (!file.type.startsWith('image/')) {
            this.toast.error(
               this.text('control.layouts.background_image_error')
            );
            (event.target as HTMLInputElement).value = '';
         } else {
            const portalName = this.portalName();
            const pageName = this.pageName();
            if (portalName && pageName) {
               this.backgroundPreviewUrl.set(URL.createObjectURL(file));
               this.uploadingBackground.set(true);

               try {
                  const result = await this.api.uploadBackground(
                     portalName,
                     pageName,
                     file
                  );
                  this.form.controls.backgroundImage.setValue(result.key);
                  this.backgroundPreviewUrl.set(
                     resolvePreviewUrl(result.key, this.apiBase)
                  );
                  this.toast.success(
                     this.text('control.layouts.background_success')
                  );
               } catch {
                  this.toast.error(
                     this.text('control.layouts.background_failed')
                  );
               } finally {
                  this.uploadingBackground.set(false);
               }
            }
         }
      }
   }

   removeBackground(): void {
      this.form.controls.backgroundImage.setValue('');
      this.backgroundPreviewUrl.set(null);
   }

   save(closeDrawer = false): Promise<void> {
      return this.writeDraft(false, closeDrawer);
   }

   publish(): Promise<void> {
      return this.writeDraft(true);
   }

   private async writeDraft(
      publish: boolean,
      closeDrawer = false
   ): Promise<void> {
      const revision = this.draft.revision();
      if (
         revision &&
         this.draftWritable() &&
         !this.saving() &&
         !this.form.invalid &&
         this.hasActivePortal() &&
         this.iconReady()
      ) {
         this.saving.set(true);
         this.errorKey.set(null);
         const portalName = this.portalName();
         const pageName = this.pageName();
         const isCurrent = () =>
            portalName === this.activePortalName() &&
            pageName === this.pageName();
         try {
            const schema = {
               ...JSON.parse(this.form.controls.schema.value),
               ...pageLayoutMeta(this.form.getRawValue())
            } as PageLayout;
            await this.draft.write(
               portalName,
               pageName,
               schema,
               revision,
               publish
            );
            if (isCurrent()) {
               this.toast.success(
                  this.text(
                     publish
                        ? 'control.layouts.publish_success'
                        : 'control.layouts.save_success'
                  )
               );
               if (closeDrawer) this.settingsDrawerOpen.set(false);
            }
         } catch (error) {
            if (isCurrent()) {
               this.errorKey.set(apiErrorCode(error) || 'error.unexpected');
               this.toast.error(this.failureMessage(error));
            }
         } finally {
            this.saving.set(false);
            if (isCurrent()) this.loadPages();
         }
      }
   }

   /** The server's localized message, e.g. for a concurrent `page_changed`. */
   private failureMessage(error: unknown): string {
      return (
         (error instanceof HttpErrorResponse
            ? resolveApiErrorMessage(error.error, this.runtime.config().locale)
            : null) ?? this.text('error.unexpected')
      );
   }
}
