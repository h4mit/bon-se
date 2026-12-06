import {
   Component,
   computed,
   untracked,
   effect,
   inject,
   signal,
   CUSTOM_ELEMENTS_SCHEMA,
   ChangeDetectionStrategy
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AssetUrlPipe, isImageAsset } from '@metabase-workspace/meta/core';
import { portalOrigin } from '@metabase-workspace/control/client';
import { ControlPortalSelectionService } from '../../../services/control-portal-selection.service';
import {
   addSectionMutation,
   appendWidgetMutation,
   appendCategoryMutation,
   getPreferredWidgetReleases,
   hasEmptyWidgetSection,
   isWidgetSection,
   placeWidgetMutation,
   removeSectionMutation,
   removeSlotMutation,
   removeWidgetMutation,
   removeCategoryMutation,
   setKycVisibilityMutation,
   setSlotPermissionsMutation,
   setSectionDirectionMutation,
   widgetChannelKey,
   widgetReleaseSummary,
   widgetStatusKey
} from '../../utils/page-layout-builder.logic';
import {
   PageItem,
   PageKycVisibility,
   PageSection,
   PageCatalogItem,
   SlotTarget
} from '../../types/page-layout-builder.types';
import { PageSlotAccess } from '../page-slot-access/page-slot-access';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import { PortalPermissionCatalogStore } from '../../stores/portal-permission-catalog.store';
import {
   assignedWidgets,
   filterCategories,
   filterWidgets,
   moveItem
} from '../../utils/page-layout-builder.search';
import { PageLayoutWidgetPicker } from '../page-layout-widget-picker/page-layout-widget-picker';
import { PageLayoutSettings } from '../page-layout-settings/page-layout-settings';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';
import { PageIconLottiePreview } from '../page-icon-lottie-preview/page-icon-lottie-preview';
import { PageActionBarPreview } from '../page-action-bar-preview/page-action-bar-preview';

@Component({
   selector: 'mcp-page-layout-builder',
   imports: [
      BackdropClickDirective,
      ReactiveFormsModule,
      AssetUrlPipe,
      PageActionBarPreview,
      PageIconLottiePreview,
      PageLayoutSettings,
      PageLayoutWidgetPicker,
      PageSlotAccess
   ],
   templateUrl: './page-layout-builder.html',
   styleUrl: './page-layout-builder.scss',
   schemas: [CUSTOM_ELEMENTS_SCHEMA],
   changeDetection: ChangeDetectionStrategy.OnPush,
   providers: [PageLayoutBuilderStore, PortalPermissionCatalogStore]
})
export class PageLayoutBuilder {
   readonly store = inject(PageLayoutBuilderStore);
   private readonly portalSelection = inject(ControlPortalSelectionService);

   readonly loading = this.store.loading;
   readonly saving = this.store.saving;
   readonly errorKey = this.store.errorKey;
   readonly showCreatePageModal = this.store.showCreatePageModal;
   readonly layout = this.store.layout;
   readonly portals = this.store.portals;
   readonly widgets = this.store.widgets;
   readonly pages = this.store.pages;
   readonly categories = this.store.categories;
   readonly settingsDrawerOpen = this.store.settingsDrawerOpen;

   readonly isImageAsset = isImageAsset;
   readonly activeSection = this.store.activeSection;
   readonly form = this.store.form;
   readonly activePortalName = this.store.activePortalName;
   readonly activePortal = this.store.activePortal;
   readonly activePortalLabel = this.store.activePortalLabel;
   readonly hasActivePortal = this.store.hasActivePortal;
   readonly hasEmptySection = computed(() =>
      hasEmptyWidgetSection(this.layout())
   );

   openSettingsDrawer(): void {
      this.settingsDrawerOpen.set(true);
   }

   readonly selectableWidgets = computed(() =>
      getPreferredWidgetReleases(this.widgets(), id => this.widgetLabel(id))
   );
   readonly sidebarTab = signal<'widgets' | 'categories'>('widgets');
   readonly sidebarSearchQuery = signal<string>('');

   readonly filteredSelectableWidgets = computed(() =>
      filterWidgets(this.selectableWidgets(), this.sidebarSearchQuery())
   );

   readonly filteredCategories = computed(() =>
      filterCategories(this.categories(), this.sidebarSearchQuery())
   );

   readonly assignedWidgets = computed(() =>
      assignedWidgets(this.layout(), id => this.widgetLabel(id))
   );

   readonly modalTarget = signal<SlotTarget | null>(null);
   readonly previewRoute = computed(() => this.portalRoute('dashboard'));

   constructor() {
      effect(() => {
         const portalName = this.activePortalName();
         untracked(() => {
            if (
               portalName &&
               portalName !== this.form.controls.portalName.value
            ) {
               this.form.patchValue({ portalName });
               this.store.load();
            }
         });
      });
      void this.store.bootstrap();
   }

   text(key: string): string {
      return this.store.text(key);
   }

   async createPage(
      pageName: string,
      labelFa: string,
      path: string
   ): Promise<void> {
      return this.store.createPage(pageName, labelFa, path);
   }

   async save(closeDrawer = false): Promise<void> {
      return this.store.save(closeDrawer);
   }

   async publish(): Promise<void> {
      return this.store.publish();
   }

   addSection(): void {
      this.store.updateSections(addSectionMutation(this.layout().sections));
   }
   addServiceCategoriesSection(): void {
      const sections = this.layout().sections;
      const usedIds = new Set(sections.map(s => s.sectionId));
      let count = sections.length;
      let newId = `section-${count + 1}`;
      while (usedIds.has(newId)) {
         count += 1;
         newId = `section-${count + 1}`;
      }
      this.store.updateSections([
         ...sections,
         {
            type: 'service-categories',
            sectionId: newId,
            direction: 'vertical'
         } as PageSection
      ]);
   }
   selectSection(id: string): void {
      this.activeSection.set(id);
   }
   removeSection(sectionId: string): void {
      const updated = removeSectionMutation(this.layout().sections, sectionId);
      this.store.updateSections(updated);
      if (this.activeSection() === sectionId) {
         this.activeSection.set(updated[0]?.sectionId ?? 'main-widgets');
      }
   }

   setSectionDirection(
      sectionId: string,
      direction: NonNullable<PageSection['direction']>
   ): void {
      this.store.updateSections(
         setSectionDirectionMutation(
            this.layout().sections,
            sectionId,
            direction
         )
      );
      this.activeSection.set(sectionId);
   }

   isWidgetSection(section: PageSection): boolean {
      return isWidgetSection(section);
   }
   removeSlot(sectionId: string, slotId: string): void {
      this.store.updateSections(
         removeSlotMutation(this.layout().sections, sectionId, slotId)
      );
   }
   dragWidget(event: DragEvent, widgetId: string): void {
      event.dataTransfer?.setData('text/plain', widgetId);
   }
   dragCategory(_event: DragEvent, categoryKey: string): void {
      _event.dataTransfer?.setData('application/x-category', categoryKey);
   }
   dropWidget(event: DragEvent, sectionId: string, slotId?: string): void {
      event.preventDefault();
      const widgetId = event.dataTransfer?.getData('text/plain') ?? '';
      if (widgetId) {
         if (slotId) {
            this.placeWidget(sectionId, slotId, widgetId);
         } else {
            this.store.updateSections(
               appendWidgetMutation(this.layout().sections, sectionId, widgetId)
            );
         }
      }
   }

   placeWidget(
      sectionId: string,
      slotId: string | undefined,
      widgetId: string
   ): void {
      this.store.updateSections(
         placeWidgetMutation(
            this.layout().sections,
            sectionId,
            slotId,
            widgetId
         )
      );
   }

   readonly draggedSectionIndex = signal<number | null>(null);

   onSectionDragStart(event: DragEvent, index: number) {
      this.draggedSectionIndex.set(index);
      if (event.dataTransfer) {
         event.dataTransfer.effectAllowed = 'move';
         event.dataTransfer.setData(
            'application/x-section-index',
            index.toString()
         );
      }
   }

   onSectionDragOver(event: DragEvent) {
      event.preventDefault();
      if (event.dataTransfer) {
         event.dataTransfer.dropEffect = 'move';
      }
   }

   onSectionDrop(event: DragEvent, dropIndex: number, sectionId: string) {
      event.preventDefault();

      const widgetId = event.dataTransfer?.getData('text/plain');
      if (widgetId) {
         this.dropWidget(event, sectionId);
      } else {
         const categoryKey = event.dataTransfer?.getData(
            'application/x-category'
         );
         if (categoryKey) {
            this.dropCategory(sectionId, categoryKey);
         } else {
            const draggedIndex = this.draggedSectionIndex();
            this.draggedSectionIndex.set(null);
            if (draggedIndex !== null && draggedIndex !== dropIndex) {
               this.store.updateSections(
                  moveItem(this.layout().sections, draggedIndex, dropIndex)
               );
            }
         }
      }
   }

   onSectionDragEnd() {
      this.draggedSectionIndex.set(null);
   }

   removeWidget(sectionId: string, slotId: string): void {
      this.store.updateSections(
         removeWidgetMutation(this.layout().sections, sectionId, slotId)
      );
   }

   setKycVisibility(
      sectionId: string,
      item: PageItem,
      kycVisibility: PageKycVisibility
   ): void {
      this.store.updateSections(
         setKycVisibilityMutation(
            this.layout().sections,
            sectionId,
            item,
            kycVisibility
         )
      );
   }

   setSlotPermissions(
      sectionId: string,
      slotId: string,
      permissions: string[]
   ): void {
      this.store.updateSections(
         setSlotPermissionsMutation(
            this.layout().sections,
            sectionId,
            slotId,
            permissions
         )
      );
   }

   dropCategory(sectionId: string, categoryKey: string): void {
      if (categoryKey) {
         this.store.updateSections(
            appendCategoryMutation(
               this.layout().sections,
               sectionId,
               categoryKey
            )
         );
      }
   }

   removeCategory(sectionId: string, categoryKey: string): void {
      this.store.updateSections(
         removeCategoryMutation(this.layout().sections, sectionId, categoryKey)
      );
   }

   categoryLabel(categoryKey: string): string {
      const category = this.categories().find(c => c.key === categoryKey);
      return category?.labelFa || categoryKey;
   }

   openWidgetModal(sectionId: string, slotId: string): void {
      this.modalTarget.set({ sectionId, slotId });
   }
   closeWidgetModal(): void {
      this.modalTarget.set(null);
   }
   selectWidget(widgetId: string): void {
      const target = this.modalTarget();
      if (target) {
         this.placeWidget(target.sectionId, target.slotId, widgetId);
         this.closeWidgetModal();
      }
   }

   widgetLabel(widgetId: string): string {
      const release = this.widgets().find(item => item.widgetId === widgetId);
      return release?.displayName || widgetId;
   }

   pageWidgetLabels(page: PageCatalogItem): string[] {
      return page.widgets.map((widgetId: string) => this.widgetLabel(widgetId));
   }

   pageKycVisibilityKey(page: PageCatalogItem): string {
      return `control.layouts.kyc_visibility_${page.kycVisibility ?? 'verified'}`;
   }

   pageDirectionCount(
      page: PageCatalogItem,
      direction: NonNullable<PageSection['direction']>
   ): number {
      return (page.sections ?? []).filter(
         (s: PageSection) => s.type === 'widgets' && s.direction === direction
      ).length;
   }

   readonly widgetReleaseSummary = widgetReleaseSummary;
   readonly widgetStatusKey = widgetStatusKey;
   readonly widgetChannelKey = widgetChannelKey;

   editPage(page: PageCatalogItem): void {
      this.form.patchValue({ pageName: page.pageName });
      this.store.load();
   }

   pagePreviewRoute(page: PageCatalogItem): string | null {
      return this.portalRoute(page.path || page.pageName);
   }

   private portalName(): string {
      return this.store.portalName();
   }
   private pageName(): string {
      return this.store.pageName();
   }

   /** Link to the page on the portal's own domain; null without a domain. */
   private portalRoute(path: string): string | null {
      const origin = portalOrigin(this.activePortal()?.domains);
      if (!origin) return null;
      const locale = this.activePortal()?.defaultLang || 'fa';
      const cleanPath = path.replace(/^\/+/, '');
      return `${origin}/${this.portalName()}/${locale}/${cleanPath}`;
   }
}
