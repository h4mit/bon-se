import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   input,
   linkedSignal,
   output,
   signal
} from '@angular/core';
import { AssetUrlPipe } from '@metabase-workspace/meta/core';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';
import { ActionBarAssetUpload } from '../../services/action-bar-asset-upload.service';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import type {
   ActionBarUpload,
   PageActionBar,
   PageActionBarBadge
} from '../../types/page-layout-builder.types';
import { isActionBarBadgeValid } from '../../utils/page-layout-builder.badge';
import { PageActionBarBadgeSection } from '../page-action-bar-badge-section/page-action-bar-badge-section';
import { PageIconUploadBox } from '../page-icon-upload-box/page-icon-upload-box';

/** Edits the action-bar title, or one of its two page shortcuts. */
@Component({
   selector: 'mcp-page-action-bar-dialog',
   imports: [
      AssetUrlPipe,
      BackdropClickDirective,
      PageActionBarBadgeSection,
      PageIconUploadBox
   ],
   templateUrl: './page-action-bar-dialog.html',
   styleUrl: './page-action-bar-dialog.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageActionBarDialog {
   readonly store = inject(PageLayoutBuilderStore);
   private readonly uploads = inject(ActionBarAssetUpload);

   readonly target = input.required<'title' | 'left' | 'right'>();
   readonly closed = output<void>();

   private readonly actionBar = computed<PageActionBar>(
      () => this.store.form.controls.actionBar.value ?? {}
   );
   readonly title = computed(() => this.actionBar().title ?? '');
   readonly action = computed(() => {
      const target = this.target();
      return target === 'title' ? undefined : this.actionBar()[target];
   });
   readonly icon = linkedSignal<ActionBarUpload | null>(() => {
      const action = this.action();
      return action?.iconUrl
         ? { url: action.iconUrl, type: action.iconType ?? 'static' }
         : null;
   });
   readonly iconUrl = computed(() => this.icon()?.url ?? null);
   readonly selectedPage = linkedSignal(() => this.action()?.pageName ?? '');
   readonly badge = linkedSignal<PageActionBarBadge | undefined>(
      () => this.action()?.badge
   );
   readonly uploading = signal(false);
   readonly canSave = computed(
      () =>
         !!this.icon() &&
         !!this.selectedPage() &&
         !this.uploading() &&
         isActionBarBadgeValid(this.badge())
   );

   async upload(event: Event): Promise<void> {
      this.uploading.set(true);
      const uploaded = await this.uploads.upload(
         event,
         this.store.portalName(),
         this.store.pageName()
      );
      this.uploading.set(false);
      if (uploaded) this.icon.set(uploaded);
   }

   selectPage(event: Event): void {
      this.selectedPage.set((event.target as HTMLSelectElement).value);
   }

   saveTitle(title: string): void {
      this.patch({ ...this.actionBar(), title: title.trim() || undefined });
   }

   saveAction(): void {
      const target = this.target();
      const icon = this.icon();
      const badge = this.badge();
      if (target !== 'title' && icon) {
         this.patch({
            ...this.actionBar(),
            [target]: {
               iconUrl: icon.url,
               iconType: icon.type,
               pageName: this.selectedPage(),
               ...(badge ? { badge } : {})
            }
         });
      }
   }

   private patch(actionBar: PageActionBar): void {
      this.store.form.patchValue({ actionBar });
      this.store.form.markAsDirty();
      this.closed.emit();
   }
}
