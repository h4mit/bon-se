import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of } from 'rxjs';
import { WIDGET_COMMUNICATION_ACTIONS as actions } from '@metabase-workspace/meta/widget-contracts';
import {
   IntentBus,
   RuntimeConfigService,
   type IntentHandler,
   type ServiceIntentContext
} from '@metabase-workspace/meta/core';
import { PortalCommunicationsClient } from '@metabase-workspace/control/client';
import { PortalAuthService } from '../portal-auth/services/portal-auth.service';
import { PortalRealtime } from './portal-realtime.service';

describe('host-owned shared realtime connection', () => {
   const authenticated = signal(false);
   const viewer = signal('viewer-a');
   const enabled = signal(true);
   const config = signal({ tenantId: 'partner', locale: 'fa' });
   const cleanup = jest.fn();
   const remove = jest.fn();
   const handlers: IntentHandler[] = [];
   const register = jest.fn((handler: IntentHandler) => {
      handlers.push(handler);
      return remove;
   });
   const next = jest.fn();
   const client = {
      events: jest.fn(() => new Observable(() => cleanup)),
      notifications: jest.fn(() => of({ items: [] })),
      read: jest.fn(() => of({})),
      messages: jest.fn(() => of({ items: [] })),
      send: jest.fn(() => of({}))
   };
   beforeEach(() => {
      jest.clearAllMocks();
      handlers.length = 0;
      authenticated.set(false);
      enabled.set(true);
      viewer.set('viewer-a');
      TestBed.configureTestingModule({
         providers: [
            PortalRealtime,
            {
               provide: RuntimeConfigService,
               useValue: {
                  featureEnabled: () => enabled(),
                  viewer,
                  config,
                  channel: () => 'web'
               }
            },
            {
               provide: PortalAuthService,
               useValue: { isAuthenticated: authenticated }
            },
            { provide: PortalCommunicationsClient, useValue: client },
            { provide: IntentBus, useValue: { register, intents$: { next } } }
         ]
      });
      TestBed.inject(PortalRealtime);
      TestBed.tick();
   });
   it('keeps anonymous pages disconnected and opens only one stream after login', () => {
      expect(client.events).not.toHaveBeenCalled();
      authenticated.set(true);
      TestBed.tick();
      expect(client.events).toHaveBeenCalledTimes(1);
      expect(register).toHaveBeenCalledTimes(4);
   });
   it('tears down the old stream and handlers on viewer change, logout and destroy', () => {
      authenticated.set(true);
      TestBed.tick();
      viewer.set('viewer-b');
      TestBed.tick();
      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(remove).toHaveBeenCalledTimes(4);
      authenticated.set(false);
      TestBed.tick();
      expect(cleanup).toHaveBeenCalledTimes(2);
      authenticated.set(true);
      TestBed.tick();
      TestBed.resetTestingModule();
      expect(cleanup).toHaveBeenCalledTimes(3);
   });
   it('does not connect while the portal feature is disabled', () => {
      enabled.set(false);
      authenticated.set(true);
      TestBed.tick();
      expect(client.events).not.toHaveBeenCalled();
   });
   async function invoke(
      action: string,
      context: ServiceIntentContext
   ): Promise<unknown> {
      const handler = handlers.find(item => item.action === action);
      if (!handler) throw new Error('handler_not_registered');
      return handler.handle(
         {
            after: 0,
            id: 'notification-01',
            conversationId: 'bot-a',
            text: 'hello',
            idempotencyKey: 'message-01',
            sourceServiceId: 'widget-chat-1.0.0'
         },
         context
      );
   }

   it.each([
      [actions.notifications, 'widget-notifications-1.2.3', 'notifications'],
      [actions.read, 'widget-notifications-1.2.3-rc.1', 'read'],
      [actions.messages, 'widget-chat-2.0.0', 'messages'],
      [actions.send, 'widget-chat-2.0.0-beta', 'send']
   ])(
      'allows %s only for its authorized release',
      async (action, sourceServiceId, method) => {
         authenticated.set(true);
         TestBed.tick();
         await expect(
            invoke(action, { sourceServiceId })
         ).resolves.toBeDefined();
         expect(
            client[method as 'notifications' | 'read' | 'messages' | 'send']
         ).toHaveBeenCalledTimes(1);
      }
   );

   it.each([
      undefined,
      '',
      'widget-chat',
      'widget-profile-1.0.0',
      'widget-transfers-1.0.0',
      'prefix-widget-chat-1.0.0'
   ])(
      'denies all handlers to source %s, including a spoofed payload source',
      async sourceServiceId => {
         authenticated.set(true);
         TestBed.tick();
         for (const action of [
            actions.notifications,
            actions.read,
            actions.messages,
            actions.send
         ]) {
            await expect(invoke(action, { sourceServiceId })).rejects.toThrow(
               'communication_source_forbidden'
            );
         }
         for (const method of [
            client.notifications,
            client.read,
            client.messages,
            client.send
         ])
            expect(method).not.toHaveBeenCalled();
      }
   );

   it('denies cross-capability access even to an approved release', async () => {
      authenticated.set(true);
      TestBed.tick();
      for (const action of [actions.notifications, actions.read])
         await expect(
            invoke(action, { sourceServiceId: 'widget-chat-1.0.0' })
         ).rejects.toThrow('communication_source_forbidden');
      for (const action of [actions.messages, actions.send])
         await expect(
            invoke(action, { sourceServiceId: 'widget-notifications-1.0.0' })
         ).rejects.toThrow('communication_source_forbidden');
      for (const method of [
         client.notifications,
         client.read,
         client.messages,
         client.send
      ])
         expect(method).not.toHaveBeenCalled();
   });
});
