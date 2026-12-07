import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createConnection } from 'mongoose';
import type { PortalLayoutSchema } from '@bon3/control-contracts';
import {
   PortalEntity,
   PortalSchema,
   ServiceCategoryEntity,
   ServiceCategorySchema
} from '../src/app/portal/schema';
import { PortalLayoutRepositoryImpl } from '../src/app/portal/pages/repository/portal-layout.repository.impl';
import { PortalPageAdminRepositoryImpl } from '../src/app/portal/pages/repository/portal-page-admin.repository.impl';
import type { PortalLayoutReleaseEnricher } from '../src/app/portal/pages/service/portal-layout-release.enricher';

async function run(): Promise<void> {
   const uri = process.env['MONGODB_TEST_URI'];
   if (!uri || !new URL(uri).pathname.startsWith('/bon3_pub03_test_')) {
      throw new Error(
         'MONGODB_TEST_URI must name an isolated bon3_pub03_test_ database'
      );
   }
   const connection = await createConnection(uri, {
      serverSelectionTimeoutMS: 5000
   }).asPromise();
   const portals = connection.model(PortalEntity.name, PortalSchema);
   const services = connection.model(
      ServiceCategoryEntity.name,
      ServiceCategorySchema
   );
   const repository = new PortalLayoutRepositoryImpl(
      portals,
      services,
      {} as PortalLayoutReleaseEnricher
   );
   const catalog = new PortalPageAdminRepositoryImpl(portals, services);
   const portal = `pub03-${randomUUID()}`;
   const content: PortalLayoutSchema = { layout: 'mobile', sections: [] };
   const conflict = (promise: Promise<unknown>) =>
      assert.rejects(promise, { message: 'page_changed' });
   try {
      await portals.collection.insertOne({
         portalName: portal,
         pages: [],
         routes: []
      });
      const page = 'dashboard';
      const first = await repository.save(portal, page, content, null);
      await conflict(repository.save(portal, page, content, null));
      const writes = await Promise.allSettled(
         ['first', 'second'].map(label =>
            repository.save(portal, page, content, first.draftRevision, {
               labelEn: label
            })
         )
      );
      assert.equal(
         writes.filter(write => write.status === 'fulfilled').length,
         1
      );
      const loser = writes.find(write => write.status === 'rejected');
      assert(loser?.reason instanceof Error);
      assert.equal(loser.reason.message, 'page_changed');
      const saved = await repository.layout(portal, page);
      assert.notEqual(saved.draftRevision, first.draftRevision);
      await conflict(repository.publish(portal, page, first.draftRevision));
      const live = await repository.publish(portal, page, saved.draftRevision);
      assert.equal(live.version, 2);
      assert.equal(
         (await catalog.list(portal))[0].hasUnpublishedChanges,
         false
      );
      await conflict(
         catalog.setActive(portal, page, false, saved.draftRevision)
      );
      const pending = await repository.save(
         portal,
         page,
         { ...content, fullBleed: true },
         live.draftRevision
      );
      assert.equal((await catalog.list(portal))[0].hasUnpublishedChanges, true);
      await catalog.setMenuVisibility(
         portal,
         page,
         true,
         pending.draftRevision
      );
      const afterVisibility = await repository.layout(portal, page);
      await conflict(catalog.delete(portal, page, live.draftRevision));
      await catalog.delete(portal, page, afterVisibility.draftRevision);
      const replacement = await repository.save(portal, page, content, null);
      assert.notEqual(replacement.draftRevision, first.draftRevision);
      await conflict(
         repository.save(portal, page, content, first.draftRevision)
      );

      await portals.collection.updateOne({ portalName: portal }, {
         $push: {
            pages: { pageName: 'legacy', version: 1, draftSchema: content }
         }
      } as never);
      const legacy = await repository.layout(portal, 'legacy');
      assert.equal(legacy.draftRevision, 'legacy:0');
      const migrated = await repository.save(
         portal,
         'legacy',
         content,
         legacy.draftRevision
      );
      assert.equal(migrated.draftRevision, 'legacy:1');
      await conflict(
         repository.publish(portal, 'legacy', legacy.draftRevision)
      );
   } finally {
      await portals.deleteOne({ portalName: portal });
      await connection.close();
   }
}

void run().catch(error => {
   console.error(error);
   process.exitCode = 1;
});
