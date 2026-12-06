import type { Logger } from '@nestjs/common';
import type { PortalSessionRepository } from '../../auth/session/repository/portal-session.repository';
import type { PortalAccessService } from '../../portal/catalog/service/portal-access.service';
import type { PortalLayoutRepository } from '../../portal/pages/repository/portal-layout.repository';
import { ProxyAccessService } from '../service/proxy-access.service';
import type { ProxyRequest, ServiceProxyTarget } from '../types/proxy.types';

const NO_ACCESS = {
   assigned: false,
   allowed: false,
   anonymousAllowed: false,
   kycDenied: false
};

describe('ProxyAccessService', () => {
   const route: ServiceProxyTarget = {
      microserviceKey: 'metapay',
      url: 'https://metapay.internal',
      path: 'v1/accounts',
      allowedMethods: ['GET'],
      widgetIds: ['account-widget']
   };

   function setup(
      access: {
         assigned: boolean;
         allowed: boolean;
         anonymousAllowed: boolean;
         kycDenied: boolean;
      },
      sessionPortal = 'metabank',
      actionBarAccess = NO_ACCESS
   ) {
      const token = jest.fn().mockResolvedValue('upstream-token');
      const layouts = {
         widgetProxyAccess: jest.fn().mockResolvedValue(access),
         actionBarProxyAccess: jest.fn().mockResolvedValue(actionBarAccess)
      } as unknown as PortalLayoutRepository;
      const service = new ProxyAccessService(
         {
            portalName: jest.fn().mockResolvedValue(sessionPortal),
            metapodAccessToken: token
         } as unknown as PortalSessionRepository,
         {
            resolveDomain: jest
               .fn()
               .mockResolvedValue({ portalName: 'metabank', locale: 'fa' })
         } as unknown as PortalAccessService,
         layouts,
         { debug: jest.fn() } as unknown as Logger
      );
      return { service, layouts, token };
   }

   it('allows an all-level widget without session or upstream token', async () => {
      const { service, layouts, token } = setup({
         assigned: true,
         allowed: true,
         anonymousAllowed: true,
         kycDenied: false
      });
      const req = {
         headers: {},
         cookies: {},
         portalContext: { portalName: 'metabank', channel: 'web' }
      } as unknown as ProxyRequest;

      await expect(service.authorize(route, req)).resolves.toBeUndefined();
      expect(token).not.toHaveBeenCalled();
      expect(layouts.widgetProxyAccess).toHaveBeenCalledWith(
         'metabank',
         ['account-widget'],
         null
      );
   });

   it('requires and attaches the vault token for an authenticated policy', async () => {
      const { service, token } = setup({
         assigned: true,
         allowed: true,
         anonymousAllowed: false,
         kycDenied: false
      });
      const req = {
         headers: {},
         cookies: { mb_session: 'session-1', mb_access: 'app-token' },
         user: {
            phone: '09121234567',
            roles: [],
            permissions: [],
            kycLevel: 'registered'
         },
         portalContext: { portalName: 'metabank', channel: 'web' }
      } as unknown as ProxyRequest;

      await expect(service.authorize(route, req)).resolves.toBe(
         'upstream-token'
      );
      expect(token).toHaveBeenCalledWith('session-1');
   });

   it('returns a stable KYC error for a mismatched exact level', async () => {
      const { service } = setup({
         assigned: true,
         allowed: false,
         anonymousAllowed: false,
         kycDenied: true
      });
      const req = {
         headers: {},
         cookies: { mb_session: 'session-1', mb_access: 'app-token' },
         user: {
            phone: '09121234567',
            roles: [],
            permissions: [],
            kycLevel: 'registered'
         },
         portalContext: { portalName: 'metabank', channel: 'web' }
      } as unknown as ProxyRequest;

      await expect(service.authorize(route, req)).rejects.toMatchObject({
         response: 'kyc_required',
         status: 403
      });
   });

   it('requires login before evaluating a protected widget KYC level', async () => {
      const { service, token } = setup({
         assigned: true,
         allowed: false,
         anonymousAllowed: false,
         kycDenied: true
      });
      const req = {
         headers: {},
         cookies: {},
         portalContext: { portalName: 'metabank', channel: 'web' }
      } as unknown as ProxyRequest;

      await expect(service.authorize(route, req)).rejects.toMatchObject({
         response: 'metapod_token_missing',
         status: 401
      });
      expect(token).not.toHaveBeenCalled();
   });

   it('rejects a cross-portal session before checking widget access', async () => {
      const { service, layouts, token } = setup({
         assigned: true,
         allowed: true,
         anonymousAllowed: false,
         kycDenied: false
      });
      const req = {
         headers: {},
         cookies: { mb_session: 'session-1', mb_access: 'app-token' },
         user: { phone: '09121234567', kycLevel: 'registered' },
         portalContext: { portalName: 'other-portal', channel: 'web' }
      } as unknown as ProxyRequest;

      await expect(service.authorize(route, req)).rejects.toMatchObject({
         response: 'portal_context_mismatch',
         status: 403
      });
      expect(layouts.widgetProxyAccess).not.toHaveBeenCalled();
      expect(token).not.toHaveBeenCalled();
   });

   describe('action-bar badges', () => {
      const anonymousGet = {
         method: 'GET',
         headers: {},
         cookies: {},
         portalContext: { portalName: 'metabank', channel: 'web' }
      } as unknown as ProxyRequest;

      it('opens the badge path of a published action bar for GET', async () => {
         const { service, layouts } = setup(NO_ACCESS, 'metabank', {
            assigned: true,
            allowed: true,
            anonymousAllowed: true,
            kycDenied: false
         });

         await expect(
            service.authorize(route, anonymousGet)
         ).resolves.toBeUndefined();
         expect(layouts.actionBarProxyAccess).toHaveBeenCalledWith(
            'metabank',
            'metapay',
            'v1/accounts',
            null
         );
      });

      it('never opens a change through the action bar', async () => {
         const { service, layouts } = setup(NO_ACCESS, 'metabank', {
            assigned: true,
            allowed: true,
            anonymousAllowed: true,
            kycDenied: false
         });

         await expect(
            service.authorize(route, {
               ...anonymousGet,
               method: 'POST'
            })
         ).rejects.toMatchObject({ message: 'portal_service_forbidden' });
         expect(layouts.actionBarProxyAccess).not.toHaveBeenCalled();
      });

      it('keeps the service closed when no page shows its badge', async () => {
         const { service } = setup(NO_ACCESS);

         await expect(
            service.authorize(route, anonymousGet)
         ).rejects.toMatchObject({ message: 'portal_service_forbidden' });
      });
   });
});
