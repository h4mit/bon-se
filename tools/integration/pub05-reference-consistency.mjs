import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import mongoose, { Schema } from 'mongoose';

const require = createRequire(import.meta.url);
const { ReferenceConsistencyRepositoryImpl } = require(
   '../../dist/apps/metabase-control/src/app/shared/reference-consistency/repository/reference-consistency.repository.impl.js'
);
const {
   ReferenceCoordinationEntity,
   ReferenceCoordinationSchema
} = require(
   '../../dist/apps/metabase-control/src/app/shared/reference-consistency/schema/reference-coordination.schema.js'
);

const uri = process.env.PUB05_TEST_MONGODB_URI;
if (!uri) throw new Error('PUB05_TEST_MONGODB_URI is required');
mongoose.set('transactionAsyncLocalStorage', true);
const connection = await mongoose.createConnection(uri).asPromise();
const coordination = connection.model(
   ReferenceCoordinationEntity.name,
   ReferenceCoordinationSchema
);
const resources = connection.model(
   'Pub05TestResource',
   new Schema({ key: { type: String, required: true, unique: true } })
);
const references = connection.model(
   'Pub05TestReference',
   new Schema({ resourceKey: String, kind: String, portalName: String })
);
const repository = new ReferenceConsistencyRepositoryImpl(
   connection,
   coordination
);

try {
   await coordination.createIndexes();
   const writerKinds = [
      'service-menu-route',
      'action-bar',
      'route-meta',
      'auth-widget',
      'draft-slot',
      'published-slot',
      'service-contract-owner'
   ];
   for (const kind of writerKinds) {
      await clear();
      const key = kind === 'service-menu-route' || kind === 'action-bar' || kind === 'route-meta'
         ? 'page:alpha:transfer'
         : 'widget:payments';
      await resources.create({ key });
      const barrier = controlledBarrier();
      const writer = repository.withActive([key], async () => {
         barrier.reached();
         await barrier.wait();
         await references.create({ resourceKey: key, kind, portalName: 'alpha' });
      });
      await barrier.untilReached;
      const deletion = repository.deleteAtomic(key, async () => {
         if (await references.exists({ resourceKey: key })) throw new Error('referenced');
         await resources.deleteOne({ key });
      });
      barrier.release();
      await writer;
      await assert.rejects(deletion, /referenced/);
      assert(await resources.exists({ key }));
   }

   for (const kind of writerKinds) {
      await clear();
      const key = kind === 'service-menu-route' || kind === 'action-bar' || kind === 'route-meta'
         ? 'page:alpha:transfer'
         : 'widget:payments';
      await resources.create({ key });
      const barrier = controlledBarrier();
      const deletion = repository.deleteAtomic(key, async () => {
         barrier.reached();
         await barrier.wait();
         await resources.deleteOne({ key });
      });
      await barrier.untilReached;
      const writer = repository.withActive([key], async () => {
         await references.create({ resourceKey: key, kind, portalName: 'alpha' });
      });
      barrier.release();
      await deletion;
      await assert.rejects(writer, error =>
         error?.response?.message === 'resource_deletion_in_progress'
      );
      assert.equal(await references.exists({ resourceKey: key }), null);
   }

   await clear();
   await resources.create({ key: 'page:alpha:transfer' });
   const remove = () =>
      repository.deleteAtomic('page:alpha:transfer', async () => {
         await resources.deleteOne({ key: 'page:alpha:transfer' });
      });
   await Promise.all([remove(), remove()]);
   assert.equal(await resources.exists({ key: 'page:alpha:transfer' }), null);

   await clear();
   const payload = { widgetId: 'payments', version: '1', artifactKeys: ['a'] };
   const firstClaim = await repository.beginDeletion('widget:payments', async () => payload);
   const resumed = await new ReferenceConsistencyRepositoryImpl(
      connection,
      coordination
   ).beginDeletion('widget:payments', async () => ({ ...payload, artifactKeys: [] }));
   assert.deepEqual(resumed, { owner: false, completed: false, operationId: firstClaim.operationId, payload });
   await Promise.all([
      repository.finishDeletion('widget:payments', firstClaim.operationId, 'deleted', async () => undefined),
      new ReferenceConsistencyRepositoryImpl(connection, coordination).finishDeletion(
         'widget:payments',
         firstClaim.operationId,
         'deleted',
         async () => undefined
      )
   ]);

   await clear();
   const stale = await repository.beginDeletion('widget:payments', async () => payload);
   await repository.finishDeletion('widget:payments', stale.operationId, 'active', async () => undefined);
   const next = await repository.beginDeletion('widget:payments', async () => ({ ...payload, version: '2' }));
   await assert.rejects(
      repository.finishDeletion('widget:payments', stale.operationId, 'active', async () => undefined),
      error => error?.response?.message === 'resource_deletion_changed'
   );
   assert.equal((await coordination.findOne({ key: 'widget:payments' }).lean()).state, 'deleting');
   await repository.finishDeletion('widget:payments', next.operationId, 'deleted', async () => undefined);

   await clear();
   await coordination.create({
      key: 'widget:legacy',
      state: 'deleting',
      revision: 1,
      payload
   });
   const legacy = await repository.beginDeletion('widget:legacy', async () => payload);
   assert(legacy.operationId);
   await repository.finishDeletion('widget:legacy', legacy.operationId, 'deleted', async () => undefined);
   assert.equal((await coordination.findOne({ key: 'widget:legacy' }).lean()).state, 'deleted');

   await repository.deleteAtomic('page:alpha:home', async () => undefined);
   assert.equal(
      await repository.withActive(['page:beta:home'], async () => 'written'),
      'written'
   );
   assert.equal(await references.countDocuments({}), 0);

   for (const key of ['page:alpha:recreated', 'widget:recreated']) {
      await repository.deleteAtomic(key, async () => undefined);
      await repository.withResourceWrite(
         key,
         () => Promise.resolve([]),
         async () => resources.create({ key })
      );
      assert(await resources.exists({ key }));
      assert.equal(
         await repository.withActive([key], async () => 'referenced'),
         'referenced'
      );
   }
   process.stdout.write('PUB-05 replica-set integration: 23 scenarios passed\n');
} finally {
   await connection.dropDatabase();
   await connection.close();
}

async function clear() {
   await Promise.all([
      coordination.deleteMany({}),
      resources.deleteMany({}),
      references.deleteMany({})
   ]);
}

function controlledBarrier() {
   let reached = () => undefined;
   let release = () => undefined;
   const untilReached = new Promise(resolve => (reached = resolve));
   const waiting = new Promise(resolve => (release = resolve));
   return { reached, release, untilReached, wait: () => waiting };
}
