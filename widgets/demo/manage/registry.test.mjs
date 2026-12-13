import assert from 'node:assert/strict';
import test from 'node:test';
import { provisionRegistry } from './registry.mjs';

function registryFixture() {
   const records = new Map([
      ['existing', { key: 'existing', status: 'paused' }]
   ]);
   const writes = [];
   async function api(method, path, payload) {
      const key = path.split('/')[2];
      if (method === 'GET') return records.get(key) ?? null;
      assert.equal(method, 'POST');
      assert.equal(path, 'admin/services');
      assert.ok(!records.has(payload.key));
      writes.push(payload.key);
      const service = {
         ...payload,
         microserviceKey: payload.key,
         status: 'active',
         ownerWidgetIds: [],
         refreshesSession: false
      };
      records.set(payload.key, service);
      return service;
   }
   return { api, records, writes };
}

test('registers the four read-only sample services and leaves existing records untouched', async () => {
   const { api, records, writes } = registryFixture();
   const keys = await provisionRegistry(api);
   assert.deepEqual([...keys].sort(), [
      'bon3-demo-accounts',
      'bon3-demo-pockets',
      'bon3-demo-privileges',
      'bon3-demo-transactions'
   ]);
   await provisionRegistry(api);
   assert.deepEqual(writes, keys);
   for (const key of keys) {
      const service = records.get(key);
      assert.deepEqual(service.methods, ['GET']);
      assert.equal(service.url, 'http://127.0.0.1:4328');
      assert.deepEqual(service.ownerWidgetIds, []);
   }
   assert.deepEqual(records.get('existing'), {
      key: 'existing',
      status: 'paused'
   });
});

test('preserves deliberate registry changes and avoids partial publication on conflict', async () => {
   const { api, records, writes } = registryFixture();
   const [missing, changed] = await provisionRegistry(api);
   records.delete(missing);
   records.get(changed).status = 'paused';
   await assert.rejects(
      provisionRegistry(api),
      /Registry configuration differs/
   );
   assert.equal(records.has(missing), false);
   assert.equal(records.get(changed).status, 'paused');
   assert.equal(writes.length, 4);
});

test('adopts matching records when two provisioning runs overlap', async () => {
   const { api, writes } = registryFixture();
   const [first, second] = await Promise.all([
      provisionRegistry(api),
      provisionRegistry(api)
   ]);
   assert.deepEqual(first, second);
   assert.deepEqual(writes, first);
});
