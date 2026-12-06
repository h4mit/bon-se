import type { Model } from 'mongoose';
import type { PortalEntity } from '../../schema/index';
import type { ServiceCategoryEntity } from '../../schema/service-category.schema';
import type { WidgetReleaseRepository } from '../../../widgets/repository/widget-release.repository';
import type { ServiceContractRepository } from '../../../widgets/repository/service-contract.repository';
import type { ViewerClaims } from '@metabase-workspace/control/contracts';
import { PortalLayoutReleaseEnricher } from '../service/portal-layout-release.enricher';
import { PortalLayoutRepositoryImpl } from '../repository/portal-layout.repository.impl';

describe('PortalLayoutRepositoryImpl Metapod permissions', () => {
   const loanPermission = 'widget:metabank-widget-loan:VIEW';
   const page = (pageName: string, requiredPermissions: string[]) => ({
      pageName,
      path: pageName,
      category: 'pages',
      labelFa: pageName,
      labelEn: pageName,
      showInMenu: true,
      order: 1,
      widgets: [],
      kycVisibility: 'all',
      status: 'published',
      version: 1,
      visibleRoles: [],
      visibleUsers: [],
      requiredPermissions,
      publishedSchema: {
         layout: 'mobile',
         sections: [
            {
               type: 'widgets',
               sectionId: 'main',
               items: [
                  {
                     type: 'slot',
                     slotId: 'loan',
                     widgetId: 'loan-widget',
                     kycVisibility: 'all',
                     requiredPermissions: [loanPermission]
                  },
                  {
                     type: 'slot',
                     slotId: 'open',
                     widgetId: 'open-widget',
                     kycVisibility: 'all'
                  }
               ]
            }
         ]
      }
   });
   const portal = {
      portalName: 'metabank',
      kycEnabled: true,
      pages: [
         page('dashboard', []),
         page('transfer', ['page:metabank-page-transfer:VIEW'])
      ]
   };
   const model = {
      findOne: jest.fn(() => ({ lean: () => Promise.resolve(portal) }))
   } as unknown as Model<PortalEntity>;
   const serviceCategoryModel = {
      find: jest.fn(() => ({ lean: () => Promise.resolve([]) }))
   } as unknown as Model<ServiceCategoryEntity>;
   const releases = {
      list: jest.fn().mockResolvedValue([
         {
            widgetId: 'any',
            version: '1.0.0',
            status: 'active',
            channel: 'stable',
            buildUrl: '/assets/widgets/w.js',
            buildUrlFa: '',
            integrity: 'sha384-x',
            integrityFa: '',
            elementTag: 'mb-widget',
            config: {}
         }
      ])
   } as unknown as WidgetReleaseRepository;
   const contracts = {
      list: jest.fn().mockResolvedValue([])
   } as unknown as ServiceContractRepository;
   const repository = new PortalLayoutRepositoryImpl(
      model,
      serviceCategoryModel,
      new PortalLayoutReleaseEnricher(releases, contracts)
   );
   const viewer = (permissions: string[]): ViewerClaims => ({
      username: '09120000000',
      roles: ['customer'],
      permissions,
      kycLevel: 'verified'
   });

   it('renders a slot without its permissions as forbidden, with no release', async () => {
      const rendered = await repository.rendered(
         'metabank',
         'dashboard',
         'fa',
         viewer([])
      );
      const items = rendered?.schema.sections[0]?.items ?? [];

      expect(items[0]).toEqual({
         type: 'slot',
         slotId: 'loan',
         access: 'forbidden'
      });
      expect(items[1]).toMatchObject({
         slotId: 'open',
         widgetId: 'open-widget',
         widgetBuildUrl: '/assets/widgets/w.js'
      });
      expect(items[1]).not.toHaveProperty('requiredPermissions');
   });

   it('renders the slot for a viewer holding its permissions', async () => {
      const rendered = await repository.rendered(
         'metabank',
         'dashboard',
         'fa',
         viewer([loanPermission])
      );

      expect(rendered?.schema.sections[0]?.items?.[0]).toMatchObject({
         slotId: 'loan',
         widgetId: 'loan-widget',
         widgetBuildUrl: '/assets/widgets/w.js'
      });
   });

   it('forbids a page whose permissions the viewer lacks', async () => {
      await expect(
         repository.resolveRendered('metabank', 'transfer', 'fa', viewer([]))
      ).resolves.toEqual({ page: null, accessError: 'page_forbidden' });
      await expect(
         repository.resolveRendered(
            'metabank',
            'transfer',
            'fa',
            viewer(['page:metabank-page-transfer:VIEW'])
         )
      ).resolves.toMatchObject({ page: { pageName: 'transfer' } });
   });

   it('denies proxy access to a widget whose slot permissions are missing', async () => {
      await expect(
         repository.widgetProxyAccess('metabank', ['loan-widget'], viewer([]))
      ).resolves.toMatchObject({
         assigned: true,
         allowed: false,
         kycDenied: false
      });
      await expect(
         repository.widgetProxyAccess(
            'metabank',
            ['loan-widget'],
            viewer([loanPermission])
         )
      ).resolves.toMatchObject({ allowed: true, anonymousAllowed: false });
   });
});
