import { HttpClient } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { map, Observable } from 'rxjs';
import type {
   WidgetVersionItem,
   WidgetBindingItem,
   AdminVersionItem,
   AdminErrorItem,
   AdminCacheItem,
   AdminAnalyticsItem,
   ServiceCategoryDto,
   WidgetReleaseItem,
   AdminPortalItem,
   AssignableControlUserRole,
   ControlUserItem
} from '../types/admin-control.types';
import { adminWriteOptions, unwrapEnvelope } from '../utils/admin-http';
import type { ApiEnvelope } from '../types/admin-http.types';

/** Admin API path; same origin, proxied to Control by the dev server. */
export const ADMIN_CONTROL_API_BASE = new InjectionToken<string>(
   'ADMIN_CONTROL_API_BASE',
   { providedIn: 'root', factory: () => '/api/admin' }
);
@Injectable({ providedIn: 'root' })
export class AdminControlService {
   private readonly http = inject(HttpClient);
   private readonly base = inject(ADMIN_CONTROL_API_BASE);

   listWidgetVersions(): Observable<WidgetVersionItem[]> {
      return this.get('/widget-version');
   }
   setWidgetVersion(payload: WidgetVersionItem): Observable<{ ok: boolean }> {
      return this.post('/widget-version', payload);
   }
   listWidgetBindings(portalName: string): Observable<WidgetBindingItem[]> {
      return this.get(`/widget-binding/${encodeURIComponent(portalName)}`);
   }
   upsertWidgetBinding(
      payload: WidgetBindingItem
   ): Observable<{ ok: boolean }> {
      return this.post('/widget-binding', payload);
   }

   listPortals(): Observable<AdminPortalItem[]> {
      return this.get('/portal-catalog');
   }
   listControlUsers(): Observable<ControlUserItem[]> {
      return this.get('/control-users');
   }
   createControlUser(payload: {
      phone: string;
      password: string;
      role: AssignableControlUserRole;
   }): Observable<ControlUserItem> {
      return this.post('/control-users', payload, true);
   }
   updateControlUser(
      id: string,
      payload: { role?: AssignableControlUserRole; active?: boolean }
   ): Observable<ControlUserItem> {
      return this.patch(
         `/control-users/${encodeURIComponent(id)}`,
         payload,
         true
      );
   }
   resetControlUserPassword(
      id: string,
      password: string
   ): Observable<ControlUserItem> {
      return this.put(
         `/control-users/${encodeURIComponent(id)}/password`,
         { password },
         true
      );
   }
   listVersions(): Observable<AdminVersionItem[]> {
      return this.get('/version');
   }
   listCache(): Observable<AdminCacheItem[]> {
      return this.get('/cache');
   }
   listErrors(): Observable<AdminErrorItem[]> {
      return this.get('/error');
   }
   listAnalytics(portalName: string): Observable<AdminAnalyticsItem[]> {
      return this.get(`/analytics/${encodeURIComponent(portalName)}`);
   }

   listServiceCategories(portalName: string): Observable<ServiceCategoryDto[]> {
      return this.get(`/service-category/${encodeURIComponent(portalName)}`);
   }
   createServiceCategory(
      portalName: string,
      payload: ServiceCategoryDto
   ): Observable<{ ok: boolean }> {
      return this.post(
         `/service-category/${encodeURIComponent(portalName)}`,
         payload,
         true
      );
   }
   updateServiceCategory(
      portalName: string,
      key: string,
      payload: ServiceCategoryDto
   ): Observable<{ ok: boolean }> {
      return this.put(
         `/service-category/${encodeURIComponent(portalName)}/${encodeURIComponent(key)}`,
         payload,
         true
      );
   }
   deleteServiceCategory(
      portalName: string,
      key: string
   ): Observable<{ ok: boolean }> {
      return this.delete(
         `/service-category/${encodeURIComponent(portalName)}/${encodeURIComponent(key)}`,
         true
      );
   }
   setServiceCategoryActive(
      portalName: string,
      key: string,
      isActive: boolean
   ): Observable<{ ok: boolean }> {
      return this.patch(
         `/service-category/${encodeURIComponent(portalName)}/${encodeURIComponent(key)}/active`,
         { isActive },
         true
      );
   }
   listWidgetReleases(widgetId?: string): Observable<WidgetReleaseItem[]> {
      const path = widgetId
         ? `/widget-release/${encodeURIComponent(widgetId)}`
         : '/widget-release';
      return this.get(path);
   }
   upsertWidgetRelease(
      payload: WidgetReleaseItem
   ): Observable<{ ok: boolean }> {
      return this.post('/widget-release', payload, true);
   }
   deleteWidgetRelease(
      widgetId: string,
      version: string
   ): Observable<{ ok: boolean }> {
      return this.delete(
         `/widget-release/${encodeURIComponent(widgetId)}/${encodeURIComponent(version)}`,
         true
      );
   }
   uploadWidgetArtifact(
      widgetId: string,
      version: string,
      artifact: File,
      kind: 'content' | 'authentication' = 'content'
   ): Observable<{
      widgetId: string;
      version: string;
      elementTag: string;
      buildUrl: string;
      integrity: string;
      artifactKey: string;
   }> {
      const body = new FormData();
      body.set('widgetId', widgetId);
      body.set('version', version);
      body.set('kind', kind);
      body.set('artifact', artifact);
      return this.post('/widget-release/upload', body, true);
   }
   setWidgetReleaseChannel(
      widgetId: string,
      version: string,
      channel: WidgetReleaseItem['channel']
   ): Observable<{ ok: boolean }> {
      return this.patch(
         `/widget-release/${encodeURIComponent(widgetId)}/${encodeURIComponent(version)}/channel`,
         { channel },
         true
      );
   }
   setWidgetReleaseStatus(
      widgetId: string,
      version: string,
      status: WidgetReleaseItem['status']
   ): Observable<{ ok: boolean }> {
      return this.patch(
         `/widget-release/${encodeURIComponent(widgetId)}/${encodeURIComponent(version)}/status`,
         { status },
         true
      );
   }

   private get<T>(path: string): Observable<T> {
      return this.http
         .get<T | ApiEnvelope<T>>(`${this.base}${path}`, {
            withCredentials: true
         })
         .pipe(map(r => unwrapEnvelope(r)));
   }
   private post<T>(path: string, body: unknown, write = false): Observable<T> {
      return this.http
         .post<T | ApiEnvelope<T>>(
            `${this.base}${path}`,
            body,
            write ? adminWriteOptions() : undefined
         )
         .pipe(map(r => unwrapEnvelope(r)));
   }
   private put<T>(path: string, body: unknown, write = false): Observable<T> {
      return this.http
         .put<T | ApiEnvelope<T>>(
            `${this.base}${path}`,
            body,
            write ? adminWriteOptions() : undefined
         )
         .pipe(map(r => unwrapEnvelope(r)));
   }
   private patch<T>(path: string, body: unknown, write = false): Observable<T> {
      return this.http
         .patch<T | ApiEnvelope<T>>(
            `${this.base}${path}`,
            body,
            write ? adminWriteOptions() : undefined
         )
         .pipe(map(r => unwrapEnvelope(r)));
   }
   private delete<T>(path: string, write = false): Observable<T> {
      const suffix = path.startsWith('/') ? path : `/${path}`;
      return this.http
         .delete<T | ApiEnvelope<T>>(
            `${this.base}${suffix}`,
            write ? adminWriteOptions() : undefined
         )
         .pipe(map(r => unwrapEnvelope(r)));
   }
}
