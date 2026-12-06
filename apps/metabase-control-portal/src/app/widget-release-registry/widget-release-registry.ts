import { HttpClient } from '@angular/common/http';
import {
   Component,
   computed,
   inject,
   signal,
   ChangeDetectionStrategy
} from '@angular/core';
import { JsonPipe, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
   ScriptLoaderService,
   WidgetHostComponent,
   WidgetRegistryService,
   normalizeWidgetScriptUrl
} from '@metabase-workspace/meta/widget-runtime';
import { LocalizationService } from '@metabase-workspace/meta/core';
import {
   AdminControlService,
   WidgetReleaseItem
} from '@metabase-workspace/control/client';
import { METABASE_WIDGET_RUNTIME } from '@metabase-workspace/meta/widget-contracts';

import { firstValueFrom } from 'rxjs';
import { buildZipArchive } from '@metabase-workspace/control/client';
import { widgetDeleteErrorKey } from './widget-release-registry.errors';

@Component({
   selector: 'mcp-widget-release-registry',
   imports: [RouterLink, WidgetHostComponent, JsonPipe, NgTemplateOutlet],
   templateUrl: './widget-release-registry.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './widget-release-registry.scss'
})
export class WidgetReleaseRegistry {
   private readonly admin = inject(AdminControlService);
   private readonly i18n = inject(LocalizationService);
   private readonly http = inject(HttpClient);
   private readonly widgetRegistry = inject(WidgetRegistryService);
   private readonly scriptLoader = inject(ScriptLoaderService);
   readonly loading = signal(false);
   readonly downloading = signal(false);
   readonly errorKey = signal<string | null>(null);
   readonly previewItem = signal<WidgetReleaseItem | null>(null);
   readonly detailItem = signal<WidgetReleaseItem | null>(null);
   readonly itemToDelete = signal<WidgetReleaseItem | null>(null);
   readonly query = signal('');
   readonly items = signal<WidgetReleaseItem[]>([]);
   readonly filtered = computed(() => {
      const q = this.query().trim().toLowerCase();
      if (!q) return this.items();
      return this.items().filter(item =>
         [item.widgetId, item.version, item.channel, item.status]
            .join(' ')
            .toLowerCase()
            .includes(q)
      );
   });

   readonly filteredActive = computed(() => {
      return this.filtered().filter(item => item.status !== 'archived');
   });

   readonly filteredArchived = computed(() => {
      return this.filtered().filter(item => item.status === 'archived');
   });

   constructor() {
      void this.load();
   }

   text(key: string): string {
      return this.i18n.t(key);
   }

   async load(): Promise<void> {
      this.loading.set(true);
      this.errorKey.set(null);
      try {
         this.items.set(await firstValueFrom(this.admin.listWidgetReleases()));
      } catch {
         this.errorKey.set('error.unexpected');
      } finally {
         this.loading.set(false);
      }
   }

   setQuery(value: string): void {
      this.query.set(value);
   }

   async setChannel(
      item: WidgetReleaseItem,
      channel: WidgetReleaseItem['channel']
   ): Promise<void> {
      await firstValueFrom(
         this.admin.setWidgetReleaseChannel(
            item.widgetId,
            item.version,
            channel
         )
      );
      await this.load();
   }

   async setStatus(
      item: WidgetReleaseItem,
      status: WidgetReleaseItem['status']
   ): Promise<void> {
      await firstValueFrom(
         this.admin.setWidgetReleaseStatus(item.widgetId, item.version, status)
      );
      await this.load();
   }

   requestDelete(item: WidgetReleaseItem, dialog: HTMLDialogElement): void {
      this.errorKey.set(null);
      this.itemToDelete.set(item);
      dialog.showModal();
   }

   cancelDelete(dialog: HTMLDialogElement): void {
      this.errorKey.set(null);
      this.itemToDelete.set(null);
      dialog.close();
   }

   async confirmDelete(dialog: HTMLDialogElement): Promise<void> {
      const item = this.itemToDelete();
      if (item) {
         this.errorKey.set(null);
         this.loading.set(true);
         try {
            await firstValueFrom(
               this.admin.deleteWidgetRelease(item.widgetId, item.version)
            );
            await this.load();
            dialog.close();
            this.itemToDelete.set(null);
         } catch (err: unknown) {
            this.errorKey.set(widgetDeleteErrorKey(err));
         } finally {
            this.loading.set(false);
         }
      }
   }

   showPreview(item: WidgetReleaseItem, dialog: HTMLDialogElement): void {
      // Resolve {locale} placeholder — use 'fa' as the default preview locale
      const resolveUrl = (url: string | undefined): string =>
         (url ?? '').replace('{locale}', 'fa');

      // Pick the effective script URL: prefer Farsi build, then English build
      // For localized widget bundles (containing {locale}), resolveUrl replaces
      // the placeholder; for separate-locale releases, buildUrlFa is already the
      // correct Farsi artifact URL
      const rawUrl = item.buildUrlFa || item.buildUrl || '';
      const scriptUrl = normalizeWidgetScriptUrl(resolveUrl(rawUrl));
      const rawIntegrity = item.buildUrlFa ? item.integrityFa : item.integrity;
      const integrity = rawIntegrity || undefined;

      if (scriptUrl) {
         // If a different URL is already cached for this widgetId under script
         // loader, clear the old entry so the new URL is loaded fresh
         const existing = this.widgetRegistry.resolve(item.widgetId);
         if (
            existing &&
            'scriptUrl' in existing &&
            existing.scriptUrl !== scriptUrl
         ) {
            this.scriptLoader.forget(existing.scriptUrl);
         }

         this.widgetRegistry.registerRemote({
            widgetId: item.widgetId,
            elementTag: item.elementTag,
            scriptUrl,
            integrity,
            runtime: METABASE_WIDGET_RUNTIME
         });
         this.previewItem.set(item);
         dialog.showModal();
      }
   }

   closePreview(dialog: HTMLDialogElement): void {
      this.previewItem.set(null);
      dialog.close();
   }

   showDetail(item: WidgetReleaseItem, dialog: HTMLDialogElement): void {
      this.detailItem.set(item);
      dialog.showModal();
   }

   closeDetail(dialog: HTMLDialogElement): void {
      this.detailItem.set(null);
      dialog.close();
   }

   async downloadRelease(item: WidgetReleaseItem): Promise<void> {
      if (!this.downloading()) {
         this.downloading.set(true);
         try {
            const entries: { name: string; data: Uint8Array }[] = [];

            const fetchEntry = async (
               url: string,
               filename: string
            ): Promise<void> => {
               if (url) {
                  try {
                     const buffer = await firstValueFrom(
                        this.http.get(normalizeWidgetScriptUrl(url), {
                           responseType: 'arraybuffer',
                           withCredentials: true
                        })
                     );
                     if (buffer.byteLength > 0) {
                        entries.push({
                           name: filename,
                           data: new Uint8Array(buffer)
                        });
                     }
                  } catch {
                     // ignore fetch errors for missing optional files
                  }
               }
            };

            const cleanId = item.widgetId.replace(/^widget\./, '');
            const prefix = `${cleanId}`;

            // 1. Determine Farsi build URL
            const faUrl = item.buildUrlFa
               ? item.buildUrlFa.replace('{locale}', 'fa')
               : item.buildUrl?.includes('{locale}')
                 ? item.buildUrl.replace('{locale}', 'fa')
                 : '';

            // 2. Determine English build URL
            const enUrl = item.buildUrl
               ? item.buildUrl.replace('{locale}', 'en')
               : '';

            // 3. Determine Metadata / Manifest URL
            let metaUrl = item.metadataUrl || '';
            if (!metaUrl && item.buildUrl) {
               metaUrl = item.buildUrl.replace(
                  /\.(\{locale\}|fa|en)?\.js$/i,
                  '.manifest.json'
               );
            }

            // Fetch all available assets (avoiding duplicate fetch if faUrl === enUrl)
            await Promise.all([
               fetchEntry(metaUrl, `${prefix}.release.json`),
               fetchEntry(faUrl || enUrl, `${prefix}.fa.js`),
               fetchEntry(
                  enUrl && enUrl !== faUrl ? enUrl : '',
                  `${prefix}.en.js`
               )
            ]);

            if (entries.length === 0) {
               this.errorKey.set('error.unexpected');
            } else {
               const zip = buildZipArchive(entries);
               const blob = new Blob([zip.buffer as ArrayBuffer], {
                  type: 'application/zip'
               });
               const a = document.createElement('a');
               a.href = URL.createObjectURL(blob);
               a.download = `${cleanId}.zip`;
               a.click();
               URL.revokeObjectURL(a.href);
            }
         } catch {
            this.errorKey.set('error.unexpected');
         } finally {
            this.downloading.set(false);
         }
      }
   }
}
