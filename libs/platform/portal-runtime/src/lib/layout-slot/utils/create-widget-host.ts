import type { IntentBus } from '@bon3/core';
import {
   assertCommunicationActionSource,
   assertCommunicationSubscriptionSource,
   canReceiveCommunicationEvent,
   isCommunicationAction,
   isWidgetAuthSessionAction,
   type WidgetIntent,
   type WidgetServiceRequest
} from '@bon3/widget-contracts';
import { filter } from 'rxjs';
import type {
   AuthWidgetSessionHandler,
   MountedWidgetHost
} from '../types/layout-slot.types';

/** Bind capabilities to this mounted release, including references retained after unmount. */
export function createWidgetHost(
   sourceServiceId: string,
   intentBus: IntentBus,
   request: <TResult>(request: WidgetServiceRequest) => Promise<TResult>,
   authSession?: AuthWidgetSessionHandler
): MountedWidgetHost {
   const subscriptions = new Set<() => void>();
   let active = true;
   const assertMounted = (): void => {
      if (!active) throw new Error('widget_host_unmounted');
   };
   return {
      api: {
         version: '1',
         execute: async <TResult>(intent: WidgetIntent): Promise<TResult[]> => {
            assertMounted();
            const { action, payload } = intent;
            if (action.startsWith('portal.auth.session.')) {
               if (
                  !authSession ||
                  !sourceServiceId ||
                  !isWidgetAuthSessionAction(action)
               )
                  throw new Error('auth_session_source_forbidden');
               if (payload !== undefined)
                  throw new Error('auth_session_payload_invalid');
               const result = await authSession(
                  action,
                  sourceServiceId,
                  assertMounted
               );
               assertMounted();
               return [result as TResult];
            }
            if (isCommunicationAction(action)) {
               assertCommunicationActionSource(action, sourceServiceId);
            }
            return intentBus.dispatch<TResult>({
               action,
               payload,
               context: { sourceServiceId }
            });
         },
         request: async <TResult>(
            input: WidgetServiceRequest
         ): Promise<TResult> => {
            assertMounted();
            // These API namespaces are owned by the BFF, outside registered services.
            if (
               !input.serviceKey ||
               !input.version ||
               ['auth', 'portal'].includes(input.serviceKey.toLowerCase()) ||
               [
                  input.serviceKey,
                  input.version,
                  ...(input.path ?? '').split('/')
               ].some(segment => segment === '.' || segment === '..')
            )
               throw new Error('widget_service_request_invalid');
            return request<TResult>(input);
         },
         subscribe: (action, callback) => {
            assertMounted();
            if (action.startsWith('portal.auth.session.'))
               throw new Error('auth_session_source_forbidden');
            const communication = isCommunicationAction(action);
            if (communication) {
               assertCommunicationSubscriptionSource(action, sourceServiceId);
            }
            const sub = intentBus.intents$
               .pipe(
                  filter(
                     intent =>
                        active &&
                        intent.action === action &&
                        (!communication ||
                           canReceiveCommunicationEvent(
                              sourceServiceId,
                              intent.payload
                           ))
                  )
               )
               .subscribe(intent => callback(intent.payload));
            const unsubscribe = (): void => {
               sub.unsubscribe();
               subscriptions.delete(unsubscribe);
            };
            subscriptions.add(unsubscribe);
            return unsubscribe;
         }
      },
      cleanup: () => {
         active = false;
         for (const unsubscribe of [...subscriptions]) unsubscribe();
      }
   };
}
