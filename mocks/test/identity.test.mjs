import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixture, persona } from './fixture.mjs';

test('registration normalizes the phone and issues an opaque session and separate CSRF marker', async t => {
   const { db, call, signup } = await fixture(t);
   const alice = persona();
   const session = await signup({ ...alice, phone: '+۹۸۹۰۰۰۰۰۰۰۰۱' });
   assert.equal(session.status, 201);
   assert.equal(session.user.phone, alice.phone);
   assert.equal(session.user.name, alice.name);
   assert.match(session.cookies[0], /HttpOnly/i);
   assert.match(session.cookies[0], /SameSite=Strict/i);
   assert.match(session.cookies[1], /^b3_csrf=/);
   assert.doesNotMatch(session.cookies[1], /HttpOnly/i);
   const secret = db.prepare('select salt, digest from users').get();
   assert.equal(secret.salt.length, 16);
   assert.equal(secret.digest.length, 64);
   const persisted = db.prepare('select token_hash from sessions').get();
   assert.ok(!session.cookie.includes(persisted.token_hash));
   const me = await call('auth/me', 'GET', undefined, session);
   assert.deepEqual(await me.json(), {
      user: session.user,
      csrfToken: session.csrfToken
   });
   assert.equal(me.headers.get('cache-control'), 'no-store');
   assert.equal(
      (
         await call('auth/login', 'POST', {
            ...alice,
            password: alice.password + 'wrong'
         })
      ).status,
      401
   );
   assert.equal(
      (
         await call('auth/logout', 'POST', undefined, session, {
            'X-CSRF-Token': ''
         })
      ).status,
      403
   );
   const logout = await call('auth/logout', 'POST', undefined, session);
   assert.equal(logout.status, 204);
   assert.ok(
      logout.headers
         .getSetCookie()
         .every(cookie => cookie.includes('Max-Age=0'))
   );
   assert.deepEqual(
      await (await call('auth/me', 'GET', undefined, session)).json(),
      { user: null, csrfToken: null }
   );
});

test('rejects invalid input and cross-origin auth before writing demo users', async t => {
   const { db, call } = await fixture(t);
   const user = persona();
   assert.equal(
      (
         await call('auth/register', 'POST', user, undefined, {
            Origin: 'https://other.invalid'
         })
      ).status,
      403
   );
   assert.equal(
      (
         await call('auth/register', 'POST', user, undefined, {
            'Content-Type': 'text/plain'
         })
      ).status,
      415
   );
   assert.equal(
      (await call('auth/register', 'POST', { ...user, name: 'a'.repeat(9000) }))
         .status,
      413
   );
   assert.equal(
      (await call('auth/register', 'POST', { ...user, password: 'short' }))
         .status,
      400
   );
   assert.equal(
      db.prepare('select count(*) as count from users').get().count,
      0
   );
});

test('concurrent registration yields one portfolio; auth is rate-limited', async t => {
   const { call, db } = await fixture(t);
   const identity = persona();
   const done = await Promise.all([
      call('auth/register', 'POST', identity),
      call('auth/register', 'POST', identity)
   ]);
   assert.deepEqual(done.map(response => response.status).sort(), [201, 409]);
   assert.equal(
      db.prepare('select count(*) as count from accounts').get().count,
      2
   );
   let last;
   for (let index = 0; index < 40; index++)
      last = await call('auth/login', 'POST', {});
   assert.equal(last.status, 429);
});

test('users, sessions and frozen cards are retained when the database reopens', async t => {
   const dir = await mkdtemp(join(tmpdir(), 'bon3-bank-test-'));
   t.after(() => rm(dir, { recursive: true, force: true }));
   const filename = join(dir, 'bank.sqlite');
   const user = persona();
   let session, cardId;
   await t.test('write', async t1 => {
      const { call, signup } = await fixture(t1, filename);
      session = await signup(user);
      const list = await (
         await call('cards', 'GET', undefined, session)
      ).json();
      cardId = list.cards[0].id;
      assert.equal(
         (await call('cards/' + cardId, 'PATCH', { frozen: true }, session))
            .status,
         200
      );
   });
   await t.test('reopen', async t2 => {
      const { call } = await fixture(t2, filename);
      const list = await (
         await call('cards', 'GET', undefined, session)
      ).json();
      assert.equal(list.cards.find(card => card.id === cardId).frozen, true);
      const response = await call('auth/login', 'POST', user, session);
      assert.equal(response.status, 200);
      assert.notEqual((await response.json()).csrfToken, session.csrfToken);
      assert.equal(
         (await call('accounts', 'GET', undefined, session)).status,
         401
      );
   });
});
