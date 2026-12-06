import {
   ChangeDetectionStrategy,
   Component,
   computed,
   inject
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { LayoutSlot } from '@bon3/portal-runtime/layout-slot';
import type { WidgetAuthSessionAction } from '@bon3/widget-contracts';
import { PortalAuthPresentationService } from '../../services/portal-auth-presentation.service';
import { PortalBiometricIntents } from '../../services/portal-biometric-intents.service';
import { PortalIntroStateService } from '../../../portal-intro/services/portal-intro-state.service';
import { portalRouteParameters } from '../../../utils/portal-route-parameters';
import { PortalWidgetSessionService } from '../../services/portal-widget-session.service';

@Component({
   selector: 'lib-portal-auth-widget',
   imports: [LayoutSlot],
   providers: [PortalBiometricIntents],
   templateUrl: './portal-auth-widget.html',
   styleUrl: './portal-auth-widget.scss',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class PortalAuthWidget {
   private readonly route = inject(ActivatedRoute);
   private readonly introState = inject(PortalIntroStateService);
   private readonly auth = inject(PortalWidgetSessionService);
   readonly presentation = inject(PortalAuthPresentationService).presentation;
   private readonly biometricSourceId = computed(
      () => this.presentation().widget?.widgetId
   );
   readonly authSession = computed(() => {
      const releaseId = this.presentation().widget?.widgetId;
      const portal = portalRouteParameters(this.route.snapshot).portalName;
      return (
         action: WidgetAuthSessionAction,
         sourceId: string,
         assertMounted: () => void
      ) =>
         this.auth.execute(action, portal, () => {
            assertMounted();
            if (
               !portal ||
               !releaseId ||
               sourceId !== releaseId ||
               this.presentation().widget?.widgetId !== releaseId ||
               portalRouteParameters(this.route.snapshot).portalName !== portal
            )
               throw new Error('auth_session_source_forbidden');
         });
   });

   constructor() {
      inject(PortalBiometricIntents).start(this.biometricSourceId);
   }

   readonly widgetConfig = computed<Record<string, unknown>>(() => {
      const presentation = this.presentation();
      const releaseConfig = presentation.widget?.config ?? {};
      const releasePresentation =
         releaseConfig['presentation'] &&
         typeof releaseConfig['presentation'] === 'object'
            ? (releaseConfig['presentation'] as Record<string, unknown>)
            : {};
      return {
         ...releaseConfig,
         presentation: {
            ...releasePresentation,
            displayName: presentation.displayName,
            authenticationRequired: presentation.authenticationRequired,
            introEnabled: presentation.introEnabled,
            loginEnabled: presentation.loginEnabled,
            registrationEnabled: presentation.registrationEnabled,
            otpEnabled: presentation.otpEnabled,
            passwordResetEnabled: presentation.passwordResetEnabled
         }
      };
   });

   onWidgetRouteChange(route: string): void {
      if (route === '/login' || route === '/register') {
         const portalName = portalRouteParameters(
            this.route.snapshot
         ).portalName;
         if (portalName) this.introState.markSeen(portalName);
      }
   }
}
