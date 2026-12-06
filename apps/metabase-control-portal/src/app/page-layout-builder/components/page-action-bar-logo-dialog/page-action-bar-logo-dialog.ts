import {
   ChangeDetectionStrategy,
   Component,
   inject,
   output,
   signal
} from '@angular/core';
import type { PortalIconType } from '@metabase-workspace/control/contracts';
import { AssetUrlPipe } from '@metabase-workspace/meta/core';
import { BackdropClickDirective } from '@metabase-workspace/meta/ui';
import { ActionBarAssetUpload } from '../../services/action-bar-asset-upload.service';
import { PageLayoutBuilderStore } from '../../stores/page-layout-builder.store';
import type { PageActionBarLogo } from '../../types/page-layout-builder.types';
import { PageIconUploadBox } from '../page-icon-upload-box/page-icon-upload-box';
import { ACTION_BAR_LOGO_SPEEDS } from './page-action-bar-logo-dialog.constants';

/**
 * Picks the logo at the start of the action bar: an image, or a `.lottie`
 * animation that replays every few seconds at a calm speed.
 */
@Component({
   selector: 'mcp-page-action-bar-logo-dialog',
   imports: [AssetUrlPipe, BackdropClickDirective, PageIconUploadBox],
   templateUrl: './page-action-bar-logo-dialog.html',
   styleUrl: './page-action-bar-logo-dialog.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageActionBarLogoDialog {
   readonly store = inject(PageLayoutBuilderStore);
   private readonly uploads = inject(ActionBarAssetUpload);

   readonly closed = output<void>();
   readonly speeds = ACTION_BAR_LOGO_SPEEDS;

   private readonly current = this.store.form.controls.actionBar.value?.logo;
   readonly url = signal(this.current?.url ?? '');
   readonly type = signal<PortalIconType>(this.current?.type ?? 'static');
   readonly selectedPage = signal(this.current?.pageName ?? '');
   readonly speed = signal(this.current?.speed ?? 0.6);
   readonly repeats = signal(
      this.current?.replayIntervalSeconds !== undefined || !this.current
   );
   readonly interval = signal(this.current?.replayIntervalSeconds ?? 8);
   readonly uploading = signal(false);

   async upload(event: Event): Promise<void> {
      this.uploading.set(true);
      const uploaded = await this.uploads.upload(
         event,
         this.store.portalName(),
         this.store.pageName()
      );
      this.uploading.set(false);
      if (uploaded) {
         this.url.set(uploaded.url);
         this.type.set(uploaded.type);
      }
   }

   setSpeed(event: Event): void {
      this.speed.set(Number((event.target as HTMLSelectElement).value));
   }

   setReplayInterval(event: Event): void {
      this.interval.set(Number((event.target as HTMLInputElement).value));
   }

   setRepeats(event: Event): void {
      this.repeats.set((event.target as HTMLInputElement).checked);
   }

   selectPage(event: Event): void {
      this.selectedPage.set((event.target as HTMLSelectElement).value);
   }

   save(): void {
      const logo: PageActionBarLogo = {
         url: this.url(),
         type: this.type(),
         ...(this.selectedPage() ? { pageName: this.selectedPage() } : {}),
         ...(this.type() === 'lottie'
            ? {
                 speed: this.speed(),
                 ...(this.repeats()
                    ? { replayIntervalSeconds: this.interval() }
                    : {})
              }
            : {})
      };
      const actionBar = this.store.form.controls.actionBar.value ?? {};
      this.store.form.patchValue({ actionBar: { ...actionBar, logo } });
      this.store.form.markAsDirty();
      this.closed.emit();
   }
}
