import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import type {
   AdminService,
   AdminServiceInput,
   AdminServicePreview,
   AdminServiceUpdate,
   ServiceWritableStatus
} from '@bon3/control-contracts';
import { ADMIN_CONTROL_API_BASE } from './admin-control.service';
import { adminWriteOptions, unwrapEnvelope } from '../utils/admin-http';
import type { ApiEnvelope } from '../types/admin-http.types';

/** Backend services: upstream target and widget access contract together. */
@Injectable({ providedIn: 'root' })
export class AdminServicesService {
   private readonly http = inject(HttpClient);
   private readonly base = inject(ADMIN_CONTROL_API_BASE);

   list(): Observable<AdminService[]> {
      return this.http
         .get<AdminService[] | ApiEnvelope<AdminService[]>>(
            `${this.base}/services`,
            { withCredentials: true }
         )
         .pipe(map(unwrapEnvelope));
   }

   preview(key: string): Observable<AdminServicePreview> {
      return this.http
         .get<AdminServicePreview | ApiEnvelope<AdminServicePreview>>(
            `${this.path(key)}/preview`,
            { withCredentials: true }
         )
         .pipe(map(reply => ('elapsedMs' in reply ? reply : reply.data)));
   }

   create(input: AdminServiceInput): Observable<AdminService> {
      return this.http
         .post<AdminService | ApiEnvelope<AdminService>>(
            `${this.base}/services`,
            input,
            adminWriteOptions()
         )
         .pipe(map(unwrapEnvelope));
   }

   update(key: string, changes: AdminServiceUpdate): Observable<AdminService> {
      return this.http
         .patch<AdminService | ApiEnvelope<AdminService>>(
            this.path(key),
            changes,
            adminWriteOptions()
         )
         .pipe(map(unwrapEnvelope));
   }

   setWidgets(key: string, widgetIds: string[]): Observable<AdminService> {
      return this.http
         .put<AdminService | ApiEnvelope<AdminService>>(
            `${this.path(key)}/widgets`,
            { widgetIds },
            adminWriteOptions()
         )
         .pipe(map(unwrapEnvelope));
   }

   setStatus(
      key: string,
      status: ServiceWritableStatus
   ): Observable<AdminService> {
      return this.http
         .put<AdminService | ApiEnvelope<AdminService>>(
            `${this.path(key)}/status`,
            { status },
            adminWriteOptions()
         )
         .pipe(map(unwrapEnvelope));
   }

   remove(key: string): Observable<{ ok: boolean }> {
      return this.http
         .delete<{ ok: boolean } | ApiEnvelope<{ ok: boolean }>>(
            this.path(key),
            adminWriteOptions()
         )
         .pipe(map(unwrapEnvelope));
   }

   private path(key: string): string {
      return `${this.base}/services/${encodeURIComponent(key)}`;
   }
}
