import {
   ChangeDetectionStrategy,
   Component,
   inject,
   input
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type { WidgetReleaseItem } from '@bon3/control-client';
import { LocalizationService } from '@bon3/core';
import { PortalManagerFormService } from '../../services/portal-manager-form.service';

@Component({
   selector: 'mcp-portal-policy',
   imports: [ReactiveFormsModule],
   templateUrl: './portal-policy.html',
   styleUrl: './portal-policy.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortalPolicy {
   readonly widgets = input.required<WidgetReleaseItem[]>();
   readonly form = inject(PortalManagerFormService).form;
   readonly i18n = inject(LocalizationService);
   readonly profileFields = [
      {
         name: 'profileEndpointPath',
         label: 'profile_endpoint',
         example: '/bon3/me'
      },
      {
         name: 'profileDecisionPath',
         label: 'profile_decision_path',
         example: 'attributes.has_account'
      },
      {
         name: 'profileRegisteredValues',
         label: 'profile_registered_values',
         example: 'false'
      },
      {
         name: 'profileVerifiedValues',
         label: 'profile_verified_values',
         example: 'true'
      }
   ];
   readonly policyChecks = [
      { name: 'kycRouteCheck', label: 'route' },
      { name: 'kycLayoutCheck', label: 'layout' },
      { name: 'kycProxyCheck', label: 'proxy' }
   ];
}
