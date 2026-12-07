import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, persona } from './fixture.mjs';

test('balances and spending reflect a coherent ledger with private accounts and cards', async t => {
   const { call, signup } = await fixture(t);
   const alice = await signup(persona(1));
   const bob = await signup(persona(2));
   const rows = async (path, user) =>
      (await (await call(path, 'GET', undefined, user)).json())[path];
   for (const resource of ['accounts', 'transactions', 'spending', 'cards']) {
      assert.equal((await call(resource)).status, 401);
   }
   const accounts = await rows('accounts', alice);
   const transactions = await rows('transactions', alice);
   const spending = await rows('spending', alice);
   const cards = await rows('cards', alice);
   const theirAccounts = await rows('accounts', bob);
   assert.equal(accounts.length, 2);
   assert.equal(cards.length, 2);
   assert.ok(
      accounts.every(
         account =>
            account.currency === 'IRR' &&
            !theirAccounts.some(other => other.id === account.id)
      )
   );
   for (const account of accounts) {
      const total = transactions
         .filter(tx => tx.accountId === account.id)
         .reduce((sum, tx) => sum + tx.amount, 0);
      assert.equal(account.balance, total);
   }
   const outgoings = transactions.reduce(
      (sum, tx) => sum - Math.min(tx.amount, 0),
      0
   );
   assert.equal(
      spending.reduce((sum, item) => sum + item.amount, 0),
      outgoings
   );
   const path = 'cards/' + cards[0].id;
   assert.equal((await call(path, 'PATCH', { frozen: true }, bob)).status, 404);
   assert.equal(
      (
         await call(path, 'PATCH', { frozen: true }, alice, {
            'X-CSRF-Token': bob.csrfToken
         })
      ).status,
      403
   );
   assert.equal((await call(path, 'PATCH', { frozen: 1 }, alice)).status, 400);
   assert.equal(
      (await call(path, 'PATCH', { frozen: true }, alice)).status,
      200
   );
   assert.equal(
      (await call(path, 'PATCH', { frozen: true }, alice)).status,
      200
   );
   assert.ok((await rows('cards', alice))[0].frozen);
   assert.ok((await rows('cards', bob)).every(card => !card.frozen));
});
