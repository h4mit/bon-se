import type { Model } from 'mongoose';
import type { PortalEntity } from '../../schema/index';
import type { ServiceCategoryEntity } from '../../schema/service-category.schema';
import type { PortalLayoutSchema } from '@bon3/control-contracts';
import { PortalLayoutRepositoryImpl } from '../repository/portal-layout.repository.impl';
import type { PortalLayoutReleaseEnricher } from '../service/portal-layout-release.enricher';

describe('page icon metadata round-trip', () => {
   const schema: PortalLayoutSchema = { layout: 'mobile', sections: [] };
   const page = {
      pageName: 'home',
      path: 'home',
      category: 'pages',
      icon: 'PAGE',
      iconType: undefined as 'static' | 'lottie' | undefined,
      order: 1,
      labelFa: 'خانه',
      labelEn: 'Home',
      showInMenu: true,
      kycVisibility: 'all',
      visibleRoles: [],
      visibleUsers: [],
      requiredPermissions: [],
      status: 'draft',
      version: 1,
      draftRevision: 1,
      draftSchema: schema,
      publishedSchema: {},
      widgets: []
   };
   const portal = { portalName: 'demo', pages: [page] };
   const model = {
      findOne: jest.fn(() => {
         const snapshot = structuredClone(portal);
         return Object.assign(Promise.resolve(snapshot), {
            lean: () => Promise.resolve(snapshot)
         });
      }),
      updateOne: jest.fn(
         (
            _filter: unknown,
            update: {
               $set?: Record<string, unknown>;
               $inc?: Record<string, number>;
            }
         ) => {
            const fields = page as unknown as Record<string, unknown>;
            for (const [key, value] of Object.entries(update.$set ?? {})) {
               fields[key.replace('pages.$.', '')] = value;
            }
            for (const [key, amount] of Object.entries(update.$inc ?? {})) {
               const field = key.replace('pages.$.', '');
               fields[field] = Number(fields[field] ?? 0) + amount;
            }
            return Promise.resolve({ matchedCount: 1 });
         }
      )
   } as unknown as Model<PortalEntity>;
   const serviceCategories = {
      find: jest.fn(() => ({ lean: () => Promise.resolve([]) })),
      updateMany: jest.fn().mockResolvedValue({})
   } as unknown as Model<ServiceCategoryEntity>;
   const repository = new PortalLayoutRepositoryImpl(
      model,
      serviceCategories,
      {} as PortalLayoutReleaseEnricher
   );

   it('retains .lottie metadata from draft save through publish and both page-menu states', async () => {
      const saved = await repository.save('demo', 'home', schema, 'legacy:1', {
         icon: 'lottie-asset-id',
         iconType: 'lottie'
      });
      await expect(repository.layout('demo', 'home')).resolves.toMatchObject({
         icon: 'lottie-asset-id',
         iconType: 'lottie'
      });
      await expect(repository.menuItems('demo', 'fa', null)).resolves.toEqual(
         []
      );

      const published = await repository.publish(
         'demo',
         'home',
         saved.draftRevision
      );
      await expect(repository.menuItems('demo', 'fa', null)).resolves.toEqual([
         expect.objectContaining({
            key: 'home',
            icon: 'lottie-asset-id',
            iconType: 'lottie'
         })
      ]);

      await repository.save('demo', 'home', schema, published.draftRevision, {
         icon: 'static-image-id'
      });
      await expect(repository.layout('demo', 'home')).resolves.toMatchObject({
         icon: 'static-image-id',
         iconType: 'static'
      });
      await expect(repository.menuItems('demo', 'en', null)).resolves.toEqual([
         expect.objectContaining({
            key: 'home',
            icon: 'static-image-id',
            iconType: 'static'
         })
      ]);
   });
});
