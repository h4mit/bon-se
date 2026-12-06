import type { IntentBus } from '@metabase-workspace/meta/core';
import {
   assertCommunicationActionSource,
   assertCommunicationSubscriptionSource,
   canReceiveCommunicationEvent,
   isCommunicationAction,
   type WidgetIntent,
   type WidgetServiceRequest
} from '@metabase-workspace/meta/widget-contracts';
import { filter } from 'rxjs';
import type { MountedWidgetHost } from '../types/layout-slot.types';

/** Bind capabilities to this mounted release, including references retained after unmount. */
export function createWidgetHost(
   sourceServiceId: string,
   intentBus: IntentBus,
   request: <TResult>(request: WidgetServiceRequest) => Promise<TResult>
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
            // Mailbox operations must use their source-authorized intent handlers.
            if (
               !input.serviceKey ||
               !input.version ||
               input.serviceKey.toLowerCase() === 'portal' ||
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
