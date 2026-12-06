import { inject, Injectable } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { filter, take } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PortalUpdateService {
   private readonly updates = inject(SwUpdate, { optional: true });
   private started = false;

   start(): void {
      if (!this.started && this.updates?.isEnabled) {
         this.started = true;

         this.updates.versionUpdates
            .pipe(
               filter(event => event.type === 'VERSION_READY'),
               take(1)
            )
            .subscribe(() => void this.activateAndReload());

         void this.updates.checkForUpdate().catch(() => undefined);
      }
   }

   private async activateAndReload(): Promise<void> {
      await this.updates?.activateUpdate();
      globalThis.location.reload();
   }
}
