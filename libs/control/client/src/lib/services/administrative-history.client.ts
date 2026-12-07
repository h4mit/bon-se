import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
   AdministrativeHistoryFilter,
   AdministrativeHistoryPage
} from '@bon3/control-contracts';
import { map, type Observable } from 'rxjs';
import type { ApiEnvelope } from '../types/admin-http.types';
import { unwrapEnvelope } from '../utils/admin-http';
import { ADMIN_CONTROL_API_BASE } from './admin-control.service';

@Injectable({ providedIn: 'root' })
export class AdministrativeHistoryClient {
   private readonly http = inject(HttpClient);
   private readonly base = inject(ADMIN_CONTROL_API_BASE);

   search(
      query: AdministrativeHistoryFilter
   ): Observable<AdministrativeHistoryPage> {
      let params = new HttpParams();
      for (const [name, value] of Object.entries(query)) {
         if (value) params = params.set(name, value);
      }
      return this.http
         .get<ApiEnvelope<AdministrativeHistoryPage>>(`${this.base}/audit`, {
            params,
            withCredentials: true
         })
         .pipe(map(unwrapEnvelope<AdministrativeHistoryPage>));
   }
}
