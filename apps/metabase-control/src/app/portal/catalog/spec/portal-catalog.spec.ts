import {
   ForbiddenException,
   NotFoundException,
   ServiceUnavailableException
} from '@nestjs/common';
import { PortalAccessService } from '../service/portal-access.service';
import { PortalCatalogRepositoryImpl } from '../repository/portal-catalog.repository.impl';
import { PortalCatalogService } from '../service/portal-catalog.service';
import { PortalRuntimeConfigService } from '../service/portal-runtime-config.service';

describe('Portal catalog access and runtime config', () => {
   const lean = jest.fn();
   const model = {
      findOne: jest.fn<{ lean: jest.Mock }, [unknown?]>(() => ({ lean })),
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      find: jest.fn(() => ({
         sort: () => ({ lean: () => ({ exec: () => Promise.resolve([]) }) })
      }))
   };
   const releases = { active: jest.fn() };
   const connection = {
      db: { collection: () => ({ findOne: () => Promise.resolve(null) }) }
   };
   const portals = new PortalCatalogRepositoryImpl(
      model as never,
      connection as never
   );
   const consistency = { withActive: jest.fn((_keys, work) => work()) };
   const catalog = new PortalCatalogService(
      portals,
      releases as never,
      consistency as never
   );
   const access = new PortalAccessService(catalog, portals);
   const config = new PortalRuntimeConfigService(catalog, releases as never);

   beforeEach(() => jest.clearAllMocks());

   it('includes archived portals in the admin list', async () => {
      await portals.list();
      expect(model.find).toHaveBeenCalledWith({
         portalName: { $ne: 'default' }
      });
   });

   it('deletes an empty portal so its domain can be reused', async () => {
      lean.mockResolvedValue({
         _id: 'portal-id',
         portalName: 'internet-bank',
         status: 'active',
         pages: [],
         routes: [],
         domains: ['ib.example.test']
      });
      await expect(catalog.delete('internet-bank')).resolves.toBeUndefined();
      expect(model.deleteOne).toHaveBeenCalledWith({
         _id: 'portal-id'
      });
   });

   it('rejects deletion while the portal still owns pages', async () => {
      lean.mockResolvedValue({
         _id: 'portal-id',
         portalName: 'internet-bank',
         status: 'active',
         pages: [{ pageName: 'dashboard' }]
      });
      await expect(catalog.delete('internet-bank')).rejects.toThrow(
         'portal_has_references'
      );
      expect(model.deleteOne).not.toHaveBeenCalled();
   });

   it('maps a browser request to PWA when the portal is PWA-only', async () => {
      lean.mockResolvedValue({
         portalName: 'mobile-only',
         status: 'active',
         channels: ['pwa', 'android', 'ios']
      });

      await expect(
         access.assertChannelAccess('mobile-only', 'web')
      ).resolves.toBe('pwa');
   });

   it('keeps a browser request on web when both web and PWA are assigned', async () => {
      lean.mockResolvedValue({
         portalName: 'hybrid',
         status: 'active',
         channels: ['web', 'pwa']
      });

      await expect(access.assertChannelAccess('hybrid', 'web')).resolves.toBe(
         'web'
      );
   });

   it('allows an assigned native channel', async () => {
      lean.mockResolvedValue({
         portalName: 'mobile-only',
         status: 'active',
         channels: ['android', 'ios']
      });

      await expect(
         access.assertChannelAccess('mobile-only', 'ios')
      ).resolves.toBe('ios');
   });

   it('treats a legacy empty channel list as web-only', async () => {
      lean.mockResolvedValue({
         portalName: 'legacy',
         status: 'active',
         channels: []
      });

      await expect(access.assertChannelAccess('legacy', 'web')).resolves.toBe(
         'web'
      );
      await expect(
         access.assertChannelAccess('legacy', 'android')
      ).rejects.toBeInstanceOf(ForbiddenException);
   });

   it('accepts a same-origin request hostname when the browser omits Origin', async () => {
      lean.mockResolvedValue({
         portalName: 'metabank',
         status: 'active',
         domains: ['metabase-portal.fam724.ir']
      });

      await expect(
         access.assertDomainAccess('metabank', {
            hostname: 'metabase-portal.fam724.ir'
         })
      ).resolves.toBeUndefined();
   });

   it('fails closed when the portal has no configured domain', async () => {
      lean.mockResolvedValue({
         portalName: 'metabank',
         status: 'active',
         domains: []
      });

      await expect(
         access.assertDomainAccess('metabank', {
            hostname: 'metabase-portal.fam724.ir'
         })
      ).rejects.toEqual(new ForbiddenException('portal_domain_not_configured'));
   });

   it('resolves the active portal and default locale from its domain', async () => {
      lean.mockResolvedValue({
         portalName: 'MetaTi',
         status: 'active',
         domains: ['metati-portal.fam724.ir'],
         supportedLanguages: ['fa', 'en']
      });

      await expect(
         access.resolveDomain('METATI-PORTAL.FAM724.IR.')
      ).resolves.toEqual({ portalName: 'metati', locale: 'fa' });
      expect(model.findOne).toHaveBeenCalledWith(
         expect.objectContaining({
            domains: {
               $regex: /^metati-portal\.fam724\.ir$/i
            },
            status: 'active'
         })
      );
   });

   it('fails closed when no active portal owns the request domain', async () => {
      lean.mockResolvedValue(null);

      await expect(access.resolveDomain('unknown.example')).rejects.toEqual(
         new NotFoundException('portal_domain_not_found')
      );
   });

   it('does not fall back to Host when an explicit Origin is denied', async () => {
      lean.mockResolvedValue({
         portalName: 'metabank',
         status: 'active',
         domains: ['metabase-portal.fam724.ir']
      });

      await expect(
         access.assertDomainAccess('metabank', {
            origin: 'https://attacker.example',
            hostname: 'metabase-portal.fam724.ir'
         })
      ).rejects.toEqual(new ForbiddenException('portal_domain_denied'));
   });

   it('fails closed when neither Origin nor request hostname exists', async () => {
      lean.mockResolvedValue({
         portalName: 'metabank',
         status: 'active',
         domains: ['metabase-portal.fam724.ir']
      });

      await expect(access.assertDomainAccess('metabank', {})).rejects.toEqual(
         new ForbiddenException('portal_origin_required')
      );
   });

   it('fails closed when an assigned auth bundle is unavailable', async () => {
      lean.mockResolvedValue({
         portalName: 'partner',
         displayName: 'Partner',
         status: 'active',
         supportedLanguages: ['fa'],
         authWidgetId: 'missing-auth-widget',
         branding: { displayName: 'Partner' }
      });
      releases.active.mockResolvedValue(null);

      await expect(config.authConfig('partner', 'fa')).rejects.toEqual(
         new ServiceUnavailableException('authentication_widget_unavailable')
      );
   });

   it('keeps a portal public when no authentication widget is assigned', async () => {
      lean.mockResolvedValue({
         portalName: 'public-partner',
         displayName: 'Public partner',
         status: 'active',
         supportedLanguages: ['fa'],
         authWidgetId: '',
         branding: { displayName: 'Public partner' }
      });

      await expect(config.authConfig('public-partner', 'fa')).resolves.toEqual(
         expect.objectContaining({
            authenticationRequired: false,
            widget: null
         })
      );
      expect(releases.active).not.toHaveBeenCalled();
   });

   it('resolves route context without looking up an authentication release', async () => {
      lean.mockResolvedValue({
         portalName: 'public-partner',
         status: 'active',
         supportedLanguages: ['fa', 'en'],
         authWidgetId: '',
         branding: {
            favicon: 'portal-icon',
            logoUrls: { sidebar: 'private-other-asset' }
         }
      });

      await expect(
         config.routeContext('public-partner', 'en')
      ).resolves.toEqual({
         portalName: 'public-partner',
         locale: 'en',
         channel: 'web',
         authenticationRequired: false,
         favicon: 'portal-icon'
      });
      expect(releases.active).not.toHaveBeenCalled();
   });

   it('resolves legacy mixed-case portal records by their canonical route name', async () => {
      lean.mockResolvedValue({
         portalName: 'Metabank',
         status: 'active',
         supportedLanguages: ['fa', 'en'],
         authWidgetId: ''
      });

      await expect(config.routeContext('metabank', 'fa')).resolves.toEqual({
         portalName: 'metabank',
         locale: 'fa',
         channel: 'web',
         authenticationRequired: false
      });

      const query = model.findOne.mock.calls.at(-1)?.[0] as {
         portalName: RegExp;
      };
      expect(query.portalName.test('Metabank')).toBe(true);
   });

   it('forces private portals to noindex in public runtime config', async () => {
      lean.mockResolvedValue({
         portalName: 'private-bank',
         portalType: 'private',
         status: 'active',
         supportedLanguages: ['fa'],
         branding: { displayName: 'Private', indexable: true }
      });

      await expect(config.runtimeConfig('private-bank', 'fa')).resolves.toEqual(
         expect.objectContaining({
            branding: expect.objectContaining({ indexable: false })
         })
      );
   });

   it('exposes explicit KYC checks in public runtime config', async () => {
      lean.mockResolvedValue({
         portalName: 'custom-policy',
         portalType: 'retail',
         status: 'active',
         supportedLanguages: ['fa'],
         kycEnabled: true,
         kycChecks: ['layout'],
         branding: { displayName: 'Custom policy' }
      });

      await expect(
         config.runtimeConfig('custom-policy', 'fa')
      ).resolves.toEqual(
         expect.objectContaining({
            kycEnabled: true,
            kycChecks: ['layout']
         })
      );
   });
});
