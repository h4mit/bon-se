import type {
   DataEnvelope,
   PortalManagerData,
   UploadedPortalLogo
} from '../types/portal-manager-api.service.types';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
   ADMIN_CONTROL_API_BASE,
   type WidgetReleaseItem
} from '@metabase-workspace/control/client';
import { firstValueFrom } from 'rxjs';
import { csrfWriteOptions } from '@metabase-workspace/control/client';
import { type PortalItem } from '../types/portal-manager.types';

@Injectable({ providedIn: 'root' })
export class PortalManagerApiService {
   private readonly http = inject(HttpClient);
   private readonly apiBase = inject(ADMIN_CONTROL_API_BASE);

   async load(): Promise<PortalManagerData> {
      const [portalResponse, releaseResponse] = await Promise.all([
         firstValueFrom(
            this.http.get<PortalItem[] | DataEnvelope<PortalItem[]>>(
               `${this.apiBase}/portal-catalog`
            )
         ),
         firstValueFrom(
            this.http.get<
               WidgetReleaseItem[] | DataEnvelope<WidgetReleaseItem[]>
            >(`${this.apiBase}/widget-release`)
         ).catch(() => [] as WidgetReleaseItem[])
      ]);
      const releases = this.unwrapList(releaseResponse);
      return {
         portals: this.unwrapList(portalResponse),
         authenticationWidgets: releases.filter(
            item => item.kind === 'authentication' && item.status === 'active'
         )
      };
   }

   save(portalName: string, payload: unknown): Promise<unknown> {
      return firstValueFrom(
         this.http.put(
            `${this.apiBase}/portal-catalog/${encodeURIComponent(portalName)}`,
            payload,
            csrfWriteOptions()
         )
      );
   }

   delete(portalName: string): Promise<unknown> {
      return firstValueFrom(
         this.http.delete(
            `${this.apiBase}/portal-catalog/${encodeURIComponent(portalName)}`,
            csrfWriteOptions()
         )
      );
   }

   async uploadLogo(
      portalName: string,
      file: File
   ): Promise<UploadedPortalLogo> {
      const body = new FormData();
      body.set('logo', file);
      const response = await firstValueFrom(
         this.http.post<UploadedPortalLogo | DataEnvelope<UploadedPortalLogo>>(
            `${this.apiBase}/portal-catalog/${encodeURIComponent(portalName)}/logo`,
            body,
            csrfWriteOptions()
         )
      );
      return this.unwrap(response);
   }

   async uploadFavicon(
      portalName: string,
      file: File
   ): Promise<UploadedPortalLogo> {
      const body = new FormData();
      body.set('favicon', file);
      const response = await firstValueFrom(
         this.http.post<UploadedPortalLogo | DataEnvelope<UploadedPortalLogo>>(
            `${this.apiBase}/portal-catalog/${encodeURIComponent(portalName)}/favicon`,
            body,
            csrfWriteOptions()
         )
      );
      return this.unwrap(response);
   }

   assetUrl(urlOrKey: string | null): string | null {
      if (!urlOrKey || urlOrKey.startsWith('blob:')) return urlOrKey;
      if (/^https?:\/\//i.test(urlOrKey)) {
         try {
            const parsed = new URL(urlOrKey);
            return parsed.pathname.startsWith('/api/assets/') ||
               parsed.pathname.startsWith('/api/admin/portal-catalog/assets/')
               ? this.assetUrl(`${parsed.pathname}${parsed.search}`)
               : null;
         } catch {
            return null;
         }
      }
      if (urlOrKey.startsWith('/api/assets/')) return urlOrKey;
      if (urlOrKey.startsWith('/api/admin/')) {
         return this.apiBase.startsWith('http')
            ? urlOrKey.replace('/api/admin', this.apiBase)
            : urlOrKey;
      }
      return urlOrKey.startsWith('/')
         ? `${this.apiBase}${urlOrKey}`
         : `/api/assets/${encodeURIComponent(urlOrKey)}`;
   }

   private unwrap<T>(response: T | DataEnvelope<T>): T {
      if (
         response &&
         typeof response === 'object' &&
         'data' in response &&
         (response as DataEnvelope<T>).data !== undefined
      ) {
         return (response as DataEnvelope<T>).data as T;
      }
      return response as T;
   }

   private unwrapList<T>(response: T[] | DataEnvelope<T[]>): T[] {
      return Array.isArray(response) ? response : (response.data ?? []);
   }
}
