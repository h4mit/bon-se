import { DestroyRef, inject, Injectable } from '@angular/core';
import {
   IntentBus,
   type ServiceIntentContext
} from '@metabase-workspace/meta/core';
import {
   WIDGET_BIOMETRIC_SETTINGS_ACTIONS,
   type WidgetBiometricEnableRequest
} from '@metabase-workspace/meta/widget-contracts';
import {
   PortalBiometricError,
   PortalBiometricService
} from './portal-biometric.service';

const PROFILE_WIDGET_ID = /^widget-profile-\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

@Injectable()
export class PortalBiometricSettingsIntents {
   private readonly intentBus = inject(IntentBus);
   private readonly biometric = inject(PortalBiometricService);
   private readonly destroyRef = inject(DestroyRef);
   private started = false;

   start(): void {
      if (!this.started) {
         this.started = true;
         const unregister = [
            this.intentBus.register({
               action: WIDGET_BIOMETRIC_SETTINGS_ACTIONS.status,
               handle: (_payload, context) => {
                  this.assertProfileWidget(context);
                  return this.biometric.status();
               }
            }),
            this.intentBus.register({
               action: WIDGET_BIOMETRIC_SETTINGS_ACTIONS.enable,
               handle: (payload, context) => {
                  this.assertProfileWidget(context);
                  return this.biometric.enable(
                     payload as WidgetBiometricEnableRequest
                  );
               }
            }),
            this.intentBus.register({
               action: WIDGET_BIOMETRIC_SETTINGS_ACTIONS.forget,
               handle: (_payload, context) => {
                  this.assertProfileWidget(context);
                  return this.biometric.forget();
               }
            })
         ];
         this.destroyRef.onDestroy(() => {
            for (const remove of unregister) remove();
         });
      }
   }

   private assertProfileWidget(context: ServiceIntentContext): void {
      if (!PROFILE_WIDGET_ID.test(context.sourceServiceId ?? '')) {
         throw new PortalBiometricError('biometric_source_forbidden');
      }
   }
}
