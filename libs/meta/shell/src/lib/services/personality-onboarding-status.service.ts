import type {
   PersonalityOnboardingStatus,
   PersonalityStatusEnvelope
} from '../types/personality-onboarding-status.service.types';
import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
   metabaseApiUrl,
   SKIP_ERROR_TOAST,
   SKIP_GLOBAL_LOADING
} from '@metabase-workspace/meta/core';
import { firstValueFrom } from 'rxjs';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';

@Injectable({ providedIn: 'root' })
export class PersonalityOnboardingStatusService {
   private readonly http = inject(HttpClient);
   private readonly auth = inject(PortalAuthService);
   private completedIdentity: string | null = null;
   private pending:
      | { identity: string; request: Promise<PersonalityOnboardingStatus> }
      | undefined;

   load(portalName: string): Promise<PersonalityOnboardingStatus> {
      const identity = `${portalName}:${this.auth.profile()?.phone ?? ''}`;
      if (this.completedIdentity === identity) {
         return Promise.resolve({ required: true, completed: true });
      }
      if (this.pending?.identity === identity) return this.pending.request;

      const request = this.request().then(status => {
         if (status.completed === true || status.required === false) {
            this.completedIdentity = identity;
         }
         return status;
      });
      this.pending = { identity, request };
      void request.then(
         () => {
            if (this.pending?.request === request) this.pending = undefined;
         },
         () => {
            if (this.pending?.request === request) this.pending = undefined;
         }
      );
      return request;
   }

   private async request(): Promise<PersonalityOnboardingStatus> {
      const response = await firstValueFrom(
         this.http.get<PersonalityStatusEnvelope>(
            metabaseApiUrl('metatig/v1/pet/onboarding/status'),
            {
               context: new HttpContext()
                  .set(SKIP_ERROR_TOAST, true)
                  .set(SKIP_GLOBAL_LOADING, true),
               withCredentials: true
            }
         )
      );
      return response.data;
   }
}
