import type {
   InstallPromptEvent,
   PwaMetric,
   CachePolicy
} from '../../types/pwa-config.types';

import {
   Component,
   computed,
   DestroyRef,
   inject,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { LocalizationService } from '@metabase-workspace/meta/core';

@Component({
   selector: 'lib-pwa-config',
   templateUrl: './pwa-config.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './pwa-config.scss'
})
export class PwaConfig {
   private readonly destroyRef = inject(DestroyRef);
   private readonly swUpdate = inject(SwUpdate, { optional: true });
   private readonly i18n = inject(LocalizationService);
   protected readonly deferredPrompt = signal<InstallPromptEvent | null>(null);

   readonly updateReady = signal(false);
   readonly checking = signal(false);
   readonly installed = signal(false);
   readonly online = signal(true);
   readonly lastCheckKey = signal('pwa.status.not_checked');
   readonly installState = computed(() =>
      this.installed()
         ? this.text('pwa.install.installed')
         : this.deferredPrompt()
           ? this.text('pwa.install.ready')
           : this.text('pwa.install.waiting')
   );
   readonly swState = computed(() =>
      this.swUpdate?.isEnabled
         ? this.text('pwa.sw.enabled')
         : this.text('pwa.sw.disabled')
   );
   readonly metrics = computed<PwaMetric[]>(() => [
      {
         label: this.text('pwa.metric.install'),
         value: this.installState(),
         tone: 'good'
      },
      {
         label: this.text('pwa.metric.connection'),
         value: this.connection(),
         tone: 'info'
      },
      {
         label: this.text('pwa.metric.worker'),
         value: this.swState(),
         tone: 'warn'
      },
      {
         label: this.text('pwa.metric.last_check'),
         value: this.text(this.lastCheckKey()),
         tone: 'info'
      }
   ]);
   readonly cachePolicies: CachePolicy[] = [
      {
         title: 'pwa.cache.app_shell.title',
         detail: 'pwa.cache.app_shell.detail',
         ttl: 'pwa.cache.app_shell.ttl'
      },
      {
         title: 'pwa.cache.runtime.title',
         detail: 'pwa.cache.runtime.detail',
         ttl: 'pwa.cache.runtime.ttl'
      },
      {
         title: 'pwa.cache.assets.title',
         detail: 'pwa.cache.assets.detail',
         ttl: 'pwa.cache.assets.ttl'
      }
   ];
   readonly capabilities = [
      'pwa.capability.standalone',
      'pwa.capability.install',
      'pwa.capability.update',
      'pwa.capability.cache'
   ];

   constructor() {
      this.bindBrowserSignals();
      this.bindServiceWorkerUpdates();
   }

   async install(): Promise<void> {
      const prompt = this.deferredPrompt();
      if (prompt) {
         await prompt.prompt();
         const choice = await prompt.userChoice;
         this.installed.set(choice.outcome === 'accepted');
         this.deferredPrompt.set(null);
      }
   }

   async checkForUpdate(): Promise<void> {
      if (!this.swUpdate?.isEnabled) {
         this.lastCheckKey.set('pwa.status.production_only');
      } else {
         this.checking.set(true);
         const found = await this.swUpdate.checkForUpdate();
         this.lastCheckKey.set(
            found ? 'pwa.status.update_found' : 'pwa.status.latest'
         );
         this.checking.set(false);
      }
   }

   async activateUpdate(): Promise<void> {
      if (this.swUpdate?.isEnabled && this.updateReady()) {
         await this.swUpdate.activateUpdate();
         location.reload();
      }
   }

   private bindBrowserSignals(): void {
      this.online.set(navigator.onLine);
      // Removed with the page: window listeners would otherwise keep every
      // visited instance of this page in memory.
      const listeners = new AbortController();
      this.destroyRef.onDestroy(() => listeners.abort());
      const options = { signal: listeners.signal };
      window.addEventListener('online', () => this.online.set(true), options);
      window.addEventListener('offline', () => this.online.set(false), options);
      window.addEventListener(
         'appinstalled',
         () => this.installed.set(true),
         options
      );
      window.addEventListener(
         'beforeinstallprompt',
         event => {
            event.preventDefault();
            this.deferredPrompt.set(event as InstallPromptEvent);
         },
         options
      );
   }

   private bindServiceWorkerUpdates(): void {
      this.swUpdate?.versionUpdates
         .pipe(takeUntilDestroyed(this.destroyRef))
         .subscribe(event => {
            if (event.type === 'VERSION_READY') {
               this.updateReady.set(true);
               this.lastCheckKey.set('pwa.status.ready');
            }
         });
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   private connection(): string {
      return this.text(
         this.online() ? 'pwa.connection.online' : 'pwa.connection.offline'
      );
   }
}
