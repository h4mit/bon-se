import type { IntentBus } from '@bon3/core';
import {
   WIDGET_COMMUNICATION_ACTIONS as actions,
   WIDGET_AUTH_SESSION_ACTIONS as sessionActions,
   type WidgetIntent
} from '@bon3/widget-contracts';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { createWidgetHost } from './create-widget-host';
import type { AuthWidgetSessionHandler } from '../types/layout-slot.types';

function setup(source: string, authSession?: AuthWidgetSessionHandler) {
   const intents$ = new Subject<{ action: string; payload: unknown }>();
   const dispatch = vi.fn().mockResolvedValue([]);
   const request = vi.fn().mockResolvedValue({});
   const bus = { intents$, dispatch } as unknown as IntentBus;
   return {
      host: createWidgetHost(source, bus, request, authSession),
      intents$,
      dispatch,
      request
   };
}

describe('mounted authentication widget session', () => {
   it('withholds session actions from ordinary slots even for the same release id', async () => {
      const { host, dispatch } = setup('team-login-1.0.0');
      for (const action of Object.values(sessionActions))
         await expect(host.api.execute({ action })).rejects.toThrow(
            'auth_session_source_forbidden'
         );
      expect(() => host.api.subscribe(sessionActions.current, vi.fn())).toThrow(
         'auth_session_source_forbidden'
      );
      expect(dispatch).not.toHaveBeenCalled();
      await expect(
         host.api.request({
            serviceKey: 'AUTH',
            version: 'portal',
            path: 'logout'
         })
      ).rejects.toThrow('widget_service_request_invalid');
   });

   it('calls only the mounted private handler and rejects widget-supplied tokens', async () => {
      const handle = vi.fn().mockResolvedValue({ token: 'display' });
      const { host, dispatch } = setup('independent-login-2.0.0', handle);
      await expect(
         host.api.execute({ action: sessionActions.current })
      ).resolves.toEqual([{ token: 'display' }]);
      expect(handle).toHaveBeenCalledExactlyOnceWith(
         sessionActions.current,
         'independent-login-2.0.0',
         expect.any(Function)
      );
      await expect(
         host.api.execute({
            action: sessionActions.rotate,
            payload: { token: 'supplied' }
         })
      ).rejects.toThrow('auth_session_payload_invalid');
      expect(dispatch).not.toHaveBeenCalled();
      host.cleanup();
      await expect(
         host.api.execute({ action: sessionActions.signOut })
      ).rejects.toThrow('widget_host_unmounted');
   });

   it('revokes in-flight reference reads when the release unmounts', async () => {
      const { host } = setup('team-login-1.0.0', async () => ({
         token: 'display'
      }));
      const result = host.api.execute({ action: sessionActions.current });
      host.cleanup();
      await expect(result).rejects.toThrow('widget_host_unmounted');
   });
});

describe('mounted widget communication authorization', () => {
   it.each([
      '',
      'widget-chat',
      'widget-chat-1.0',
      'widget-chat-extra-1.0.0',
      'prefix-widget-chat-1.0.0',
      'widget-chat-1.0.0-extra/other',
      'widget-chat-1.0.0\n',
      'widget-profile-1.0.0',
      'widget-transfers-1.0.0'
   ])('rejects mailbox subscriptions and actions for %s', async source => {
      const { host, intents$, dispatch } = setup(source);
      expect(() => host.api.subscribe(actions.event, vi.fn())).toThrow(
         'communication_source_forbidden'
      );
      expect(intents$.observed).toBe(false);
      for (const action of [
         actions.notifications,
         actions.read,
         actions.messages,
         actions.send
      ]) {
         await expect(host.api.execute({ action })).rejects.toThrow(
            'communication_source_forbidden'
         );
      }
      expect(dispatch).not.toHaveBeenCalled();
   });

   it('delivers only chat events to a versioned chat release', () => {
      const { host, intents$ } = setup('widget-chat-1.2.3-rc.1');
      const receive = vi.fn();
      const unsubscribe = host.api.subscribe(actions.event, receive);
      const chat = {
         version: 1,
         type: 'chat.message.created',
         data: { text: 'private-chat' }
      };
      intents$.next({
         action: actions.event,
         payload: {
            version: 1,
            type: 'notification.created',
            data: { text: 'private-notification' }
         }
      });
      intents$.next({
         action: actions.event,
         payload: { version: 1, type: 'notification.read' }
      });
      intents$.next({ action: actions.event, payload: null });
      intents$.next({
         action: actions.event,
         payload: { ...chat, version: 2 }
      });
      intents$.next({ action: actions.event, payload: chat });
      expect(receive).toHaveBeenCalledExactlyOnceWith(chat);
      unsubscribe();
      expect(intents$.observed).toBe(false);
   });

   it('delivers notification/read events without chat content to a notifications release', () => {
      const { host, intents$ } = setup('widget-notifications-2.0.0');
      const receive = vi.fn();
      host.api.subscribe(actions.event, receive);
      for (const type of [
         'notification.created',
         'notification.read',
         'chat.message.created'
      ]) {
         intents$.next({
            action: actions.event,
            payload: { version: 1, type }
         });
      }
      expect(receive.mock.calls.map(([payload]) => payload.type)).toEqual([
         'notification.created',
         'notification.read'
      ]);
      host.cleanup();
      expect(intents$.observed).toBe(false);
   });

   it.each(['widget-chat-1.0.0', 'widget-notifications-1.0.0'])(
      'rejects subscribing to command payloads and unknown reserved actions for %s',
      async source => {
         const { host } = setup(source);
         for (const action of [
            actions.send,
            actions.read,
            'portal.chat.future.v1'
         ]) {
            expect(() => host.api.subscribe(action, vi.fn())).toThrow(
               'communication_source_forbidden'
            );
         }
         await expect(
            host.api.execute({
               action: actions.event,
               payload: { version: 1, type: 'notification.created' }
            })
         ).rejects.toThrow('communication_source_forbidden');
      }
   );

   it('binds requests to the host release and ignores a widget-supplied context', async () => {
      const { host, dispatch } = setup('widget-chat-1.0.0');
      const intent = {
         action: actions.send,
         payload: { text: 'hello' },
         context: { sourceServiceId: 'widget-notifications-1.0.0' }
      };
      await host.api.execute(intent as WidgetIntent);
      expect(dispatch).toHaveBeenCalledWith({
         action: actions.send,
         payload: { text: 'hello' },
         context: { sourceServiceId: 'widget-chat-1.0.0' }
      });
      await expect(host.api.execute({ action: actions.read })).rejects.toThrow(
         'communication_source_forbidden'
      );
   });

   it('allows notification operations and rejects chat operations for notification releases', async () => {
      const { host, dispatch } = setup('widget-notifications-1.0.0');
      for (const action of [actions.notifications, actions.read])
         await host.api.execute({ action });
      for (const action of [actions.messages, actions.send])
         await expect(host.api.execute({ action })).rejects.toThrow(
            'communication_source_forbidden'
         );
      expect(dispatch).toHaveBeenCalledTimes(2);
   });

   it('revokes retained host capabilities and subscriptions after cleanup', async () => {
      const { host, intents$, dispatch, request } = setup('widget-chat-1.0.0');
      const receive = vi.fn();
      host.api.subscribe(actions.event, receive);
      host.cleanup();
      intents$.next({
         action: actions.event,
         payload: { version: 1, type: 'chat.message.created' }
      });
      expect(receive).not.toHaveBeenCalled();
      expect(intents$.observed).toBe(false);
      await expect(host.api.execute({ action: actions.send })).rejects.toThrow(
         'widget_host_unmounted'
      );
      await expect(
         host.api.request({ serviceKey: 'example', version: 'v1' })
      ).rejects.toThrow('widget_host_unmounted');
      expect(() => host.api.subscribe(actions.event, receive)).toThrow(
         'widget_host_unmounted'
      );
      expect(dispatch).not.toHaveBeenCalled();
      expect(request).not.toHaveBeenCalled();
   });

   it.each([
      {
         serviceKey: '',
         version: 'portal',
         path: 'partner/fa/communications/notifications'
      },
      {
         serviceKey: 'example',
         version: '',
         path: '../../portal/partner/fa/communications/notifications'
      },
      {
         serviceKey: 'portal',
         version: 'partner',
         path: 'fa/communications/notifications'
      },
      {
         serviceKey: 'PORTAL',
         version: 'partner',
         path: 'fa/communications/notifications'
      },
      {
         serviceKey: 'example',
         version: 'v1',
         path: '../../portal/partner/fa/communications/notifications'
      },
      {
         serviceKey: 'example',
         version: '..',
         path: 'portal/partner/fa/communications/notifications'
      }
   ])(
      'does not expose mailbox routes through the generic request API: %j',
      async input => {
         const { host, request } = setup('widget-transfers-1.0.0');
         await expect(host.api.request(input)).rejects.toThrow(
            'widget_service_request_invalid'
         );
         expect(request).not.toHaveBeenCalled();
      }
   );

   it('preserves legitimate registered-service requests', async () => {
      const { host, request } = setup('widget-transfers-1.0.0');
      const input = {
         serviceKey: 'example',
         version: 'v1',
         path: 'balance',
         method: 'GET' as const
      };
      await host.api.request(input);
      expect(request).toHaveBeenCalledExactlyOnceWith(input);
   });

   it('preserves unrelated public events and intents', async () => {
      const { host, intents$, dispatch } = setup('widget-transfers-1.0.0');
      const receive = vi.fn();
      host.api.subscribe('transfer.completed', receive);
      intents$.next({ action: 'transfer.completed', payload: { done: true } });
      expect(receive).toHaveBeenCalledExactlyOnceWith({ done: true });
      await host.api.execute({
         action: 'portal.theme.set',
         payload: { name: 'sport' }
      });
      expect(dispatch).toHaveBeenCalledTimes(1);
      host.cleanup();
   });
});
