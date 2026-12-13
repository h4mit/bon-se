import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createRegistrySampleServer } from '../registry-samples.mjs';

test('registry bank samples read a single isolated, read-only portfolio', async t => {
   const server = createRegistrySampleServer();
   server.listen(0, '127.0.0.1');
   await once(server, 'listening');
   t.after(() => new Promise(resolve => server.close(resolve)));
   const base = 'http://127.0.0.1:' + server.address().port + '/api/';
   const url = field => base + 'bon3-demo-' + field + '/1/sample';
   const results = {};
   for (const key of ['accounts', 'transactions', 'pockets', 'privileges']) {
      const response = await fetch(url(key));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      results[key] = await response.json();
   }
   const { accounts } = results.accounts;
   const { transactions } = results.transactions;
   assert.equal(accounts.length, 2);
   assert.equal(transactions.length, 8);
   for (const account of accounts) {
      const sum = transactions
         .filter(transaction => transaction.accountId === account.id)
         .reduce((balance, transaction) => balance + transaction.amount, 0);
      assert.equal(sum, account.balance);
   }
   assert.equal(results.pockets.pockets[0].id, 'travel');
   assert.equal(results.privileges.points, 4800);
   assert.equal(results.privileges.privileges[0].id, 'lounge');
   const unchanged = await fetch(url('accounts'), {
      headers: { cookie: 'ignored=1', 'x-bon3-user': 'someone-else' }
   });
   assert.deepEqual(await unchanged.json(), results.accounts);
   const foreign = await fetch(url('accounts'), {
      headers: { origin: 'https://unrelated.invalid' }
   });
   assert.equal(foreign.status, 403);
   assert.equal(foreign.headers.get('access-control-allow-origin'), null);
   assert.equal((await fetch(url('accounts') + '?user=other')).status, 404);
   assert.equal((await fetch(url('unknown'))).status, 404);
   assert.equal((await fetch(url('pockets'), { method: 'PATCH' })).status, 405);
   assert.equal(
      (await fetch(url('privileges'), { method: 'POST' })).status,
      405
   );
});
