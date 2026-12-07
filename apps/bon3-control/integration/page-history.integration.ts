import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { PortalLayoutSchema } from '@bon3/control-contracts';
import { pageHistoryFixture } from './page-history.fixture';

async function run(): Promise<void> {
   const portal = `history-${randomUUID()}`;
   const page = 'dashboard';
   const actor = {
      type: 'control-user',
      id: '507f1f77bcf86cd799439011'
   } as const;
   const args = [actor, portal, page] as const;
   const widgetId = `widget-${randomUUID()}`;
   const schema: PortalLayoutSchema = {
      layout: 'mobile',
      sections: [
         {
            type: 'widgets',
            sectionId: 'services',
            items: [{ type: 'slot', slotId: 'primary' }]
         }
      ]
   };
   const fixture = await pageHistoryFixture(portal, widgetId);
   const { layouts, audits, routes, catalog, authoring, history } = fixture;
   try {
      const created = await authoring.save(...args, schema, {}, null);
      const updated = await authoring.save(
         ...args,
         schema,
         { labelEn: 'Private editor content' },
         created.draftRevision
      );
      await assert.rejects(authoring.publish(...args, created.draftRevision), {
         message: 'page_changed'
      });
      const assigned = await authoring.assignWidget(
         ...args,
         'services',
         'primary',
         widgetId,
         updated.draftRevision
      );
      const published = await authoring.publish(
         ...args,
         assigned.draftRevision
      );
      await catalog.setField(
         ...args,
         'setActive',
         false,
         published.draftRevision
      );
      const active = await layouts.layout(portal, page);
      await catalog.setField(
         ...args,
         'setMenuVisibility',
         false,
         active.draftRevision
      );
      await authoring.upsertRouteMeta(actor, portal, 'fa', page, '/home', {
         private: true
      });
      const last = await layouts.layout(portal, page);
      const before = (await history.search({ portalName: portal })).entries;
      assert.deepEqual(before.map(row => row.action).reverse(), [
         'page.create',
         'page.update',
         'page.assign-widget',
         'page.publish',
         'page.set-active',
         'page.set-visibility',
         'page.update-route'
      ]);
      assert.deepEqual(before.map(row => row.resultingRevision).reverse(), [
         1,
         2,
         3,
         4,
         5,
         6,
         undefined
      ]);
      assert(
         before.every(row => row.actorId === actor.id && row.targetId === page)
      );
      const invalid = 'p'.repeat(257);
      await assert.rejects(
         authoring.save(actor, portal, invalid, schema, {}, null),
         /targetId/
      );
      assert.equal(await layouts.exists(portal, invalid), false);
      assert.equal(
         await audits.countDocuments({ portalName: portal }),
         before.length
      );
      await catalog.deletePage(...args, last.draftRevision);
      await catalog.deletePage(...args, last.draftRevision);
      const deleted = await history.search({
         portalName: portal,
         action: 'page.delete'
      });
      assert.equal(deleted.entries.length, 1);
      assert.equal(deleted.entries[0].expectedRevision, 6);
      assert.equal(deleted.entries[0].resultingRevision, undefined);
      assert.equal(await routes.countDocuments({ portalName: portal }), 0);
   } finally {
      await fixture.close();
   }
}

void run().catch(error => {
   console.error(error);
   process.exitCode = 1;
});
