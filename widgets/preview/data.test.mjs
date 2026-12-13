import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { persona } from '../../mocks/test/fixture.mjs';
import { fixture } from './data-fixture.mjs';

test('opt-in credential file seeds only the transient authentication database', async t => {
   const directory = await mkdtemp(join(tmpdir(), 'bon3-preview-test-'));
   t.after(() => rm(directory, { recursive: true, force: true }));
   const file = join(directory, 'password');
   const { phone, password } = persona(7);
   await writeFile(file, password + '\n', { mode: 0o600 });
   const call = await fixture(t, {
      WIDGET_PREVIEW_PHONE: phone,
      WIDGET_PREVIEW_PASSWORD_FILE: file
   });
   const signedIn = await call('auth', '/demo-api/auth/login', 'POST', {
      phone,
      password
   });
   assert.equal(signedIn.statusCode, 200);
   assert.equal(signedIn.body.user.phone, phone);
   const profile = await call('profile', 'profile');
   assert.notEqual(profile.body.name, signedIn.body.user.name);
});

test('preview credentials validate in memory; content always displays the sample customer', async t => {
   const call = await fixture(t);
   const identity = persona();
   const register = '/demo-api/auth/register';
   const login = '/demo-api/auth/login';
   const created = await call('auth', register, 'POST', identity);
   assert.equal(created.statusCode, 201);
   assert.equal(created.body.user.name, identity.name);
   assert.equal(created.headers['Set-Cookie'], undefined);
   assert.deepEqual(Object.keys(created.body), ['user']);
   assert.equal(
      (await call('auth', login, 'POST', identity)).body.user.id,
      created.body.user.id
   );
   assert.equal(
      (
         await call('auth', login, 'POST', {
            ...identity,
            password: persona().password
         })
      ).statusCode,
      401
   );
   assert.equal(
      (await call('profile', login, 'POST', identity)).statusCode,
      403
   );
   const profile = await call('profile', 'profile');
   assert.equal(profile.statusCode, 200);
   assert.notEqual(profile.body.name, identity.name);
   assert.equal(
      (await call('profile', 'sign-out', 'POST', {})).statusCode,
      204
   );
   assert.deepEqual((await call('profile', 'profile')).body, profile.body);
   const fresh = await fixture(t);
   assert.equal((await fresh('auth', login, 'POST', identity)).statusCode, 401);
});

test('preview routes cover every widget and enforce the selected widget and portal', async t => {
   const call = await fixture(t);
   const routes = {
      accounts: 'accounts',
      activity: 'transactions',
      spending: 'spending',
      cards: 'cards',
      profile: 'profile',
      pulse: 'pulse',
      pockets: 'pockets',
      membership: 'membership',
      privileges: 'privileges'
   };
   for (const [key, operation] of Object.entries(routes))
      assert.equal((await call(key, operation)).statusCode, 200, key);
   assert.equal((await call('cards', 'accounts')).statusCode, 403);
   assert.equal(
      (await call('accounts', '/preview-api/cards/cards')).statusCode,
      403
   );
   assert.equal((await call('auth', 'accounts')).statusCode, 403);
   assert.equal(
      (await call('membership', 'privileges/lounge', 'POST', {})).statusCode,
      403
   );
});

test('preview card, savings and VIP writes use the ledger and reset in a fresh preview', async t => {
   const call = await fixture(t);
   const [card] = (await call('cards', 'cards')).body.cards;
   assert.equal(
      (await call('cards', 'cards/' + card.id, 'PATCH', { frozen: true })).body
         .card.frozen,
      true
   );
   assert.equal((await call('cards', 'cards')).body.cards[0].frozen, true);
   const [goal] = (await call('pockets', 'pockets')).body.pockets;
   const body = { expectedSaved: goal.saved, amount: 1000 };
   assert.equal(
      (await call('pockets', 'pockets/travel', 'PATCH', body)).body.pockets[0]
         .saved,
      goal.saved + 1000
   );
   assert.equal(
      (await call('pockets', 'pockets/travel', 'PATCH', body)).statusCode,
      409
   );
   const before = (await call('privileges', 'privileges')).body;
   await call('privileges', 'privileges/lounge', 'POST', {});
   const points = (await call('membership', 'membership')).body.membership
      .points;
   assert.equal(points, before.points - before.privileges[0].cost);
   assert.equal(
      (await (await fixture(t))('membership', 'membership')).body.membership
         .points,
      before.points
   );
});

test('preview API accepts loopback callers and same-origin JSON writes only', async t => {
   const call = await fixture(t);
   const signout = headers => call('profile', 'sign-out', 'POST', {}, headers);
   assert.equal((await signout({ origin: undefined })).statusCode, 403);
   assert.equal(
      (await signout({ origin: 'http://localhost:4331' })).statusCode,
      403
   );
   assert.equal(
      (await signout({ 'sec-fetch-site': 'cross-site' })).statusCode,
      403
   );
   assert.equal(
      (await signout({ 'content-type': 'text/plain' })).statusCode,
      415
   );
   assert.equal(
      (await call('cards', 'cards', 'GET', undefined, {}, '192.0.2.4'))
         .statusCode,
      403
   );
});
