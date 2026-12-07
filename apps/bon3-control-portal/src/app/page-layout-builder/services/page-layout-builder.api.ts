import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, map, type Observable } from 'rxjs';
import { csrfWriteOptions } from '@bon3/control-client';
import {
   PageLayout,
   PageLayoutDraft,
   PageCatalogItem,
   PortalCatalogItem,
   WidgetRelease
} from '../types/page-layout-builder.types';
import { ADMIN_CONTROL_API_BASE } from '@bon3/control-client';
import type {
   PortalPermissionCatalog,
   PublishedPageDraft,
   SavedPageDraft
} from '@bon3/control-contracts';

@Injectable({ providedIn: 'root' })
export class PageLayoutBuilderApi {
   private readonly http = inject(HttpClient);
   private readonly base = inject(ADMIN_CONTROL_API_BASE);

   layout(portalName: string, pageName: string): Observable<PageLayoutDraft> {
      return this.http
         .get<{ data?: PageLayoutDraft } | PageLayoutDraft>(
            this.path(portalName, pageName),
            { withCredentials: true }
         )
         .pipe(
            map(response => {
               if ('layout' in response) return response;
               if (!response.data)
                  throw new Error('Layout response has no data.');
               return response.data;
            })
         );
   }

   async save(
      portalName: string,
      pageName: string,
      schema: PageLayout,
      draftRevision: string | null
   ): Promise<SavedPageDraft> {
      const response = await firstValueFrom(
         this.http.put<SavedPageDraft | { data: SavedPageDraft }>(
            this.path(portalName, pageName),
            { ...schema, draftRevision },
            csrfWriteOptions()
         )
      );
      return 'data' in response ? response.data : response;
   }

   async publish(
      portalName: string,
      pageName: string,
      draftRevision: string
   ): Promise<PublishedPageDraft> {
      const response = await firstValueFrom(
         this.http.post<PublishedPageDraft | { data: PublishedPageDraft }>(
            `${this.path(portalName, pageName)}/publish`,
            { draftRevision },
            csrfWriteOptions()
         )
      );
      return 'data' in response ? response.data : response;
   }

   uploadIcon(
      portalName: string,
      pageName: string,
      file: File
   ): Promise<{ key: string; url: string }> {
      return this.uploadAsset(this.path(portalName, pageName), 'icon', file);
   }

   uploadBackground(
      portalName: string,
      pageName: string,
      file: File
   ): Promise<{ key: string; url: string }> {
      return this.uploadAsset(
         this.path(portalName, pageName),
         'background',
         file
      );
   }

   private async uploadAsset(
      path: string,
      field: 'icon' | 'background',
      file: File
   ): Promise<{ key: string; url: string }> {
      const formData = new FormData();
      formData.set(field, file);
      const response = await firstValueFrom(
         this.http.post<
            | { data?: { key: string; url: string } }
            | { key: string; url: string }
         >(`${path}/${field}`, formData, csrfWriteOptions())
      );
      if ('url' in response) return response;
      if (!response.data) throw new Error('Upload response has no data.');
      return response.data;
   }

   async portals(): Promise<PortalCatalogItem[]> {
      const response = await firstValueFrom(
         this.http.get<{ data?: PortalCatalogItem[] } | PortalCatalogItem[]>(
            `${this.base}/portal-catalog`,
            { withCredentials: true }
         )
      );
      return Array.isArray(response) ? response : (response.data ?? []);
   }

   async widgets(): Promise<WidgetRelease[]> {
      const response = await firstValueFrom(
         this.http.get<{ data?: WidgetRelease[] } | WidgetRelease[]>(
            `${this.base}/widget-release`,
            { withCredentials: true }
         )
      );
      const items = Array.isArray(response) ? response : (response.data ?? []);
      return items.filter(item => item.status === 'active');
   }

   pages(portalName: string): Observable<PageCatalogItem[]> {
      return this.http
         .get<{ data?: PageCatalogItem[] } | PageCatalogItem[]>(
            `${this.base}/page-layout/portal/${encodeURIComponent(portalName)}/pages`,
            { withCredentials: true }
         )
         .pipe(
            map(response =>
               Array.isArray(response) ? response : (response.data ?? [])
            )
         );
   }

   /** The portal's Keycloak page/widget permission keys. */
   permissionCatalog(portalName: string): Observable<PortalPermissionCatalog> {
      return this.http
         .get<{ data?: PortalPermissionCatalog } | PortalPermissionCatalog>(
            `${this.base}/portal-catalog/${encodeURIComponent(portalName)}/permissions`,
            { withCredentials: true }
         )
         .pipe(
            map(response => {
               const catalog = 'page' in response ? response : response.data;
               if (!catalog) throw new Error('Permission catalog has no data.');
               return catalog;
            })
         );
   }

   private path(portalName: string, pageName: string): string {
      return `${this.base}/page-layout/${encodeURIComponent(portalName)}/${encodeURIComponent(pageName)}`;
   }
}
