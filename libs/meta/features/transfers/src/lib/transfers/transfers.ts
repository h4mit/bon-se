import { Component, ChangeDetectionStrategy } from '@angular/core';
import { PageLayout } from '@metabase-workspace/meta/portal-runtime';
// import { Capacitor, registerPlugin } from '@capacitor/core';

// export interface AppUILibraryPlugin {
//    openLibrary(): Promise<void>;
// }

// const AppUILibrary = registerPlugin<AppUILibraryPlugin>('AppUILibraryPlugin');

@Component({
   selector: 'lib-transfers',
   imports: [PageLayout],
   templateUrl: './transfers.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './transfers.scss'
})
export class Transfers {
   //  readonly isNativePlatform = Capacitor.isNativePlatform();
   //  async openNativeLibrary() {
   //     if (this.isNativePlatform) {
   //        await AppUILibrary.openLibrary();
   //     } else {
   //        console.log('AppUILibrary is only available on native iOS platform.');
   //     }
   //  }
}
