import test from 'node:test';
import assert from 'node:assert/strict';
import { ServerResponse } from 'node:http';
import { demoGateway } from '../../widgets/demo/gateway.mjs';
import { readBankSession } from '../bank.mjs';
import { fixture, persona } from './fixture.mjs';

test('widget gateway binds each route to the widget published on this portal', async () => {
   const releases = {
      pockets: { widgetId: 'pockets-1' },
      privileges: { widgetId: 'vip-1' },
      profile: { widgetId: 'profile-1' }
   };
   const forwarded = [];
   const bank = async (req, res) => {
      forwarded.push(req.url);
      res.end();
      return true;
   };
   const route = demoGateway(null, bank, releases, {
      id: 'bon3-neo',
      widgetKeys: ['pockets', 'profile']
   });
   async function check(method, path, widgetId) {
      const url = '/api/bon3-bank-demo/1/' + path;
      const req = { method, url, headers: { 'x-bon3-widget': widgetId } };
      const res = new ServerResponse(req);
      await route(req, res, path);
      assert.equal(req.url, url);
      return res.statusCode;
   }
   assert.equal(await check('GET', 'privileges', 'vip-1'), 403);
   assert.equal(await check('GET', 'pockets', 'profile-1'), 403);
   assert.equal(await check('GET', 'pockets', 'pockets-1'), 200);
   assert.equal(await check('PATCH', 'pockets/travel', 'pockets-1'), 200);
   assert.equal(await check('POST', 'sign-out', 'profile-1'), 200);
   assert.deepEqual(forwarded, [
      '/demo-api/pockets',
      '/demo-api/pockets/travel',
      '/demo-api/auth/logout'
   ]);
});

test('pre-upgrade sessions remain valid only on the original bank', async t => {
   const bank = await fixture(t);
   const original = await bank.signup(persona());
   bank.db.prepare('DELETE FROM session_portals').run();
   const req = { headers: { cookie: original.cookie } };
   assert.equal(readBankSession(bank.db, req).user.id, original.user.id);
   for (const id of ['bon3-neo', 'bon3-onyx'])
      assert.equal(readBankSession(bank.db, req, id).user, null);
});
