import { HttpClient, HttpContext } from '@angular/common/http';
import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { PortalUserThemePreference } from '@metabase-workspace/control/contracts';
import {
   AppSettingsService,
   IntentBus,
   metabaseApiUrl,
   PortalRouteContextService,
   RuntimeConfigService,
   SettingsChangedPayload,
   SKIP_SUCCESS_TOAST
} from '@metabase-workspace/meta/core';
import { filter, firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PortalThemePreferenceService {
   private readonly http = inject(HttpClient);
   private readonly settings = inject(AppSettingsService);
   private readonly runtime = inject(RuntimeConfigService);
   private readonly routeContext = inject(PortalRouteContextService);
   private readonly intents = inject(IntentBus);
   private readonly destroyRef = inject(DestroyRef);
   private started = false;
   private suppressedTheme: string | null = null;
   private persistedTheme: string | null = null;
   /** The viewer whose saved theme is applied, and its in-flight load. */
   private loaded: { key: string; request: Promise<void> } | null = null;

   start(): void {
      if (!this.started) {
         this.started = true;
         this.intents.intents$
            .pipe(
               filter(intent => intent.action === 'settings.changed'),
               takeUntilDestroyed(this.destroyRef)
            )
            .subscribe(intent => this.onSettingsChanged(intent.payload));
      }
   }

   /**
    * The auth guard runs on every navigation; the saved theme only changes
    * with the viewer (or through `set`), so it is fetched once per viewer.
    * A failed fetch falls back to the portal default and is retried on the
    * next navigation, as before.
    */
   load(): Promise<void> {
      if (!this.isPersistent()) return Promise.resolve();
      const key = `${this.runtime.config().tenantId}:${this.runtime.viewer()}`;
      if (this.loaded?.key !== key) {
         const request = this.fetchPreference().then(
            fetched => {
               if (!fetched) this.forget(key);
            },
            (error: unknown) => {
               this.forget(key);
               throw error;
            }
         );
         this.loaded = { key, request };
      }
      return this.loaded.request;
   }

   private async fetchPreference(): Promise<boolean> {
      let preference: PortalUserThemePreference | null;
      try {
         preference = await firstValueFrom(
            this.http.get<PortalUserThemePreference>(
               metabaseApiUrl('auth/portal/theme')
            )
         );
      } catch {
         this.apply(this.portalDefaultTheme());
         return false;
      }
      if (!preference) return false;
      this.assertPortal(preference);
      this.persistedTheme = preference.name;
      this.apply(preference.name);
      return true;
   }

   private forget(key: string): void {
      if (this.loaded?.key === key) this.loaded = null;
   }

   async set(name: string): Promise<string> {
      if (!this.isPersistent()) {
         this.settings.setTheme(name);
         return name;
      }
      const preference = await this.save(name);
      this.assertPortal(preference);
      this.persistedTheme = preference.name;
      this.apply(preference.name);
      return preference.name;
   }

   private onSettingsChanged(payload: unknown): void {
      const change = payload as Partial<SettingsChangedPayload>;
      const name = change.current?.theme;
      if (name && change.changedKeys?.includes('theme')) {
         if (this.suppressedTheme === name) {
            this.suppressedTheme = null;
         } else {
            if (this.isPersistent()) {
               void this.persistLocalSelection(name);
            }
         }
      }
   }

   private async persistLocalSelection(name: string): Promise<void> {
      try {
         const preference = await this.save(name);
         this.assertPortal(preference);
         this.persistedTheme = preference.name;
         this.apply(preference.name);
      } catch {
         if (this.persistedTheme) this.apply(this.persistedTheme);
      }
   }

   private apply(name: string): void {
      if (this.settings.settings().theme !== name) {
         this.suppressedTheme = name;
         this.settings.setTheme(name);
      }
   }

   private isPersistent(): boolean {
      return this.routeContext.context()?.authenticationRequired === true;
   }

   private portalDefaultTheme(): string {
      const config = this.runtime.config();
      return config.branding?.defaultTheme ?? config.theme;
   }

   private save(name: string): Promise<PortalUserThemePreference> {
      return firstValueFrom(
         this.http.put<PortalUserThemePreference>(
            metabaseApiUrl('auth/portal/theme'),
            { name },
            {
               context: new HttpContext().set(SKIP_SUCCESS_TOAST, true)
            }
         )
      );
   }

   private assertPortal(preference: PortalUserThemePreference): void {
      if (preference.portalName !== this.runtime.config().tenantId) {
         throw new Error('portal_theme_context_mismatch');
      }
   }
}
