import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject,
   signal
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AssetUrlPipe } from '@metabase-workspace/meta/core';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import type {
   ActionBarTarget,
   PageActionBar
} from '../../types/page-layout-builder.types';
import { PageActionBarDialog } from '../page-action-bar-dialog/page-action-bar-dialog';
import { PageActionBarLogoDialog } from '../page-action-bar-logo-dialog/page-action-bar-logo-dialog';
import { PageIconLottiePreview } from '../page-icon-lottie-preview/page-icon-lottie-preview';

/**
 * A live copy of the portal's page header (Teyf `app-header`): logo at the
 * start, title in the middle, shortcuts together at the end, with the same
 * height and spacing. Every part opens its own editor.
 */
@Component({
   selector: 'mcp-page-action-bar-preview',
   imports: [
      AssetUrlPipe,
      PageActionBarDialog,
      PageActionBarLogoDialog,
      PageIconLottiePreview
   ],
   templateUrl: './page-action-bar-preview.html',
   styleUrl: './page-action-bar-preview.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageActionBarPreview {
   readonly store = inject(PageLayoutBuilderStore);
   readonly editing = signal<ActionBarTarget | null>(null);

   private readonly value = toSignal(
      this.store.form.controls.actionBar.valueChanges,
      { initialValue: this.store.form.controls.actionBar.value }
   );
   readonly fixed = toSignal(
      this.store.form.controls.actionBarFixed.valueChanges,
      { initialValue: this.store.form.controls.actionBarFixed.value }
   );
   readonly actionBar = computed<PageActionBar>(() => this.value() ?? {});
   /** Same order as the portal: `right` next to the title, `left` in the corner. */
   readonly shortcuts = computed(() =>
      (['right', 'left'] as const).map(side => {
         const action = this.actionBar()[side];
         return {
            side,
            iconUrl: action?.iconUrl || null,
            lottie: action?.iconType === 'lottie',
            badge: action?.badge?.style ?? null
         };
      })
   );

   edit(target: ActionBarTarget): void {
      this.editing.set(target);
   }

   remove(target: Exclude<ActionBarTarget, 'title'>, event: Event): void {
      event.stopPropagation();
      const next = { ...this.actionBar() };
      delete next[target];
      this.store.form.patchValue({ actionBar: next });
      this.store.form.markAsDirty();
   }
}
