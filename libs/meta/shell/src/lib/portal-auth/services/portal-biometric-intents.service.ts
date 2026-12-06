import { DestroyRef, inject, Injectable, type Signal } from '@angular/core';
import {
   IntentBus,
   type ServiceIntentContext
} from '@metabase-workspace/meta/core';
import {
   WIDGET_BIOMETRIC_ACTIONS,
   type WidgetBiometricEnableRequest
} from '@metabase-workspace/meta/widget-contracts';
import {
   PortalBiometricError,
   PortalBiometricService
} from './portal-biometric.service';

@Injectable()
export class PortalBiometricIntents {
   private readonly intentBus = inject(IntentBus);
   private readonly biometric = inject(PortalBiometricService);
   private readonly destroyRef = inject(DestroyRef);
   private started = false;

   start(authorizedSourceId: Signal<string | undefined>): void {
      if (!this.started) {
         this.started = true;
         const unregister = [
            this.intentBus.register({
               action: WIDGET_BIOMETRIC_ACTIONS.status,
               handle: (_payload, context) => {
                  this.assertAuthorized(context, authorizedSourceId());
                  return this.biometric.status();
               }
            }),
            this.intentBus.register({
               action: WIDGET_BIOMETRIC_ACTIONS.enable,
               handle: (payload, context) => {
                  this.assertAuthorized(context, authorizedSourceId());
                  return this.biometric.enable(
                     payload as WidgetBiometricEnableRequest
                  );
               }
            }),
            this.intentBus.register({
               action: WIDGET_BIOMETRIC_ACTIONS.login,
               handle: (_payload, context) => {
                  this.assertAuthorized(context, authorizedSourceId());
                  return this.biometric.login();
               }
            }),
            this.intentBus.register({
               action: WIDGET_BIOMETRIC_ACTIONS.forget,
               handle: (_payload, context) => {
                  this.assertAuthorized(context, authorizedSourceId());
                  return this.biometric.forget();
               }
            })
         ];
         this.destroyRef.onDestroy(() => {
            for (const remove of unregister) remove();
         });
      }
   }

   private assertAuthorized(
      context: ServiceIntentContext,
      authorizedSourceId: string | undefined
   ): void {
      if (
         !authorizedSourceId ||
         context.sourceServiceId !== authorizedSourceId
      ) {
         throw new PortalBiometricError('biometric_source_forbidden');
      }
   }
}
