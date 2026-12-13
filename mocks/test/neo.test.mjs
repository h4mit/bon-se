import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, persona } from './fixture.mjs';

test('pocket contributions persist by owner, fit the goal and leave the ledger intact', async t => {
   const { call, signup } = await fixture(t, ':memory:', 'bon3-neo');
   const alice = await signup(persona());
   const bob = await signup(persona(2));
   const snapshot = async (route, session) =>
      (await call(route, 'GET', undefined, session)).json();
   const update = (body, user = alice, headers = {}) =>
      call('pockets/travel', 'PATCH', body, user, headers);
   const initial = await snapshot('pockets', alice);
   const before = initial.pockets.find(p => p.id === 'travel');
   const accounts = await snapshot('accounts', alice);
   const amount = before.target - before.saved;
   const request = { amount, expectedSaved: before.saved };
   assert.equal(
      (await update(request, alice, { 'X-CSRF-Token': '' })).status,
      403
   );
   for (const value of [0, -1, 0.5, '1000', amount + 1])
      assert.equal(
         (await update({ amount: value })).status,
         value === amount + 1 ? 409 : 400
      );
   const races = await Promise.all([update(request), update(request)]);
   assert.deepEqual(races.map(r => r.status).sort(), [200, 409]);
   assert.equal(
      (await snapshot('pockets', alice)).pockets[0].saved,
      before.target
   );
   assert.deepEqual(await snapshot('pockets', bob), initial);
   assert.deepEqual(await snapshot('accounts', alice), accounts);
   assert.equal(
      (await call('membership', 'GET', undefined, alice)).status,
      404
   );
});

test('weekly pulse returns seven ordered UTC days and matches the authenticated ledger', async t => {
   const { call, signup } = await fixture(t, ':memory:', 'bon3-neo');
   const session = await signup(persona());
   const { days } = await (
      await call('pulse', 'GET', undefined, session)
   ).json();
   const { transactions } = await (
      await call('transactions', 'GET', undefined, session)
   ).json();
   assert.equal(days.length, 7);
   assert.equal(days[6].day, new Date().toISOString().slice(0, 10));
   for (const [i, row] of days.entries()) {
      if (i)
         assert.equal(
            Date.parse(row.day) - Date.parse(days[i - 1].day),
            86_400_000
         );
      const tx = transactions.filter(entry =>
         entry.occurredAt.startsWith(row.day)
      );
      assert.equal(
         row.credit,
         tx.reduce((total, entry) => total + Math.max(0, entry.amount), 0)
      );
      assert.equal(
         row.debit,
         tx.reduce((total, entry) => total + Math.max(0, -entry.amount), 0)
      );
   }
});
