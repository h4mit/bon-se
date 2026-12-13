import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { enrollClubMember } from '../club.mjs';
import { fixture, persona } from './fixture.mjs';

test('Onyx membership gates login, scopes sessions and spends points once per privilege', async t => {
   const dir = await mkdtemp(join(tmpdir(), 'bon3-onyx-test-'));
   const file = join(dir, 'demo.sqlite');
   const alice = persona();
   const bob = persona(2);
   try {
      await t.test('enroll explicitly and redeem', async t1 => {
         const neo = await fixture(t1, file, 'bon3-neo');
         const vip = await fixture(t1, file, 'bon3-onyx');
         const neoSession = await neo.signup(alice);
         await neo.signup(bob);
         assert.equal((await vip.signup(persona(3))).status, 403);
         assert.equal((await vip.login(alice)).status, 403);
         assert.throws(
            () => enrollClubMember(neo.db, persona(4).phone),
            /account_not_found/
         );
         assert.equal(enrollClubMember(neo.db, alice.phone).enrolled, true);
         assert.equal(enrollClubMember(neo.db, bob.phone).enrolled, true);
         const member = await vip.login(alice);
         const other = await vip.login(bob);
         assert.equal(member.status, 200);
         assert.equal(
            (await vip.call('accounts', 'GET', undefined, neoSession)).status,
            401
         );
         assert.equal(
            (await neo.call('accounts', 'GET', undefined, member)).status,
            401
         );
         const redeem = (kind, headers) =>
            vip.call('privileges/' + kind, 'POST', {}, member, headers);
         assert.equal(
            (await redeem('lounge', { 'X-CSRF-Token': '' })).status,
            403
         );
         assert.equal((await redeem('unknown')).status, 404);
         const claims = await Promise.all([redeem('lounge'), redeem('lounge')]);
         for (const claim of claims) {
            assert.equal(claim.status, 200);
            assert.equal((await claim.json()).points, 3400);
         }
         assert.equal((await redeem('concierge')).status, 200);
         assert.equal((await redeem('dining')).status, 409);
         assert.equal(enrollClubMember(neo.db, alice.phone).enrolled, false);
         const untouched = await (
            await vip.call('privileges', 'GET', undefined, other)
         ).json();
         assert.equal(untouched.points, 4800);
         assert.ok(untouched.privileges.every(item => !item.redeemed));
         vip.db
            .prepare('DELETE FROM club_members WHERE user_id=?')
            .run(other.user.id);
         assert.equal(
            (await vip.call('accounts', 'GET', undefined, other)).status,
            401
         );
      });
      await t.test('reopen and recover club status', async t2 => {
         const vip = await fixture(t2, file, 'bon3-onyx');
         const session = await vip.login(alice);
         const { membership } = await (
            await vip.call('membership', 'GET', undefined, session)
         ).json();
         assert.deepEqual(membership, {
            name: alice.name,
            points: 800,
            tier: 'onyx'
         });
         const current = await (
            await vip.call('privileges', 'GET', undefined, session)
         ).json();
         assert.deepEqual(
            current.privileges
               .filter(item => item.redeemed)
               .map(item => item.id),
            ['lounge', 'concierge']
         );
         assert.equal(
            (await vip.call('pulse', 'GET', undefined, session)).status,
            404
         );
      });
   } finally {
      await rm(dir, { recursive: true, force: true });
   }
});
