import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import https from 'node:https';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// Run against an extracted Keycloak 26.8.2 distribution and a freshly built provider JAR.
const directory = fileURLToPath(new URL('../', import.meta.url));
const distribution = process.env.BON3_TEST_KEYCLOAK_DIST;
const provider = path.join(directory, 'target/portal-provider-1.0.0.jar');

test('portal accounts and OTP against an isolated Keycloak realm', { skip: !distribution, timeout: 300_000 }, async t => {
   const temp = await mkdtemp(path.join(os.tmpdir(), 'bon3-keycloak-test-'));
   let proc;
   let gateway;
   t.after(async () => {
      if (proc && proc.exitCode == null && proc.signalCode == null) {
         const exit = once(proc, 'exit');
         proc.kill();
         await exit;
      }
      if (gateway?.listening) {
         gateway.closeAllConnections();
         await new Promise(resolve => gateway.close(resolve));
      }
      await rm(temp, { recursive: true, force: true, maxRetries: 4, retryDelay: 400 });
   });
   const home = path.join(temp, 'server');
   await cp(distribution, home, { recursive: true, filter: name => !['data', 'providers'].includes(path.basename(name)) });
   await mkdir(path.join(home, 'providers'), { recursive: true });
   await mkdir(path.join(home, 'data/import'), { recursive: true });
   await cp(provider, path.join(home, 'providers/bon3.jar'));

   const password = `Secure!${randomBytes(20).toString('hex')}a1`;
   const secret = randomBytes(32).toString('hex');
   const smsToken = randomBytes(32).toString('hex');
   const cert = path.join(temp, 'test.p12');
   execFileSync('keytool', ['-genkeypair', '-alias', 'test', '-storetype', 'PKCS12', '-keystore', cert,
      '-storepass', password, '-keypass', password, '-keyalg', 'RSA', '-keysize', '2048', '-validity', '1',
      '-dname', 'CN=localhost', '-ext', 'SAN=ip:127.0.0.1'], { stdio: 'ignore' });
   const deliveries = new Map();
   gateway = https.createServer({ pfx: await readFile(cert), passphrase: password }, async (req, res) => {
      if (req.method !== 'POST' || req.headers.authorization !== 'Bearer ' + smsToken) {
         res.writeHead(401).end();
      } else {
         const chunks = [];
         for await (const chunk of req) chunks.push(chunk);
         const { phone, code } = JSON.parse(Buffer.concat(chunks));
         assert.match(code, /^[0-9]{5}$/);
         deliveries.set(phone, code);
         res.writeHead(204).end();
      }
   });
   gateway.listen(0, '127.0.0.1');
   await once(gateway, 'listening');

   const clientId = 'portal-test';
   const realm = JSON.parse(await readFile(path.join(directory, 'realm/portal-realm.json'), 'utf8'));
   realm.roles = { client: { [clientId]: [{ name: 'shop/page:home:read' }] } };
   const users = ['login', 'reset', 'rename', 'first', 'locked', 'other', 'resender'];
   const phones = Object.fromEntries(users.map((name, index) => [name, '0912000001' + index]));
   realm.users = users.map(username => ({
      username, enabled: true, credentials: [{ type: 'password', value: password, temporary: false }],
      requiredActions: username === 'first' ? ['UPDATE_PASSWORD'] : [],
      clientRoles: { [clientId]: ['shop/page:home:read'] },
      attributes: { 'bon3.project': [username === 'other' ? 'other-shop' : 'shop'], phone_number: [phones[username]],
         phone_number_verified: ['true'], 'bon3.national_code': ['0013542710'], 'bon3.legacy_subject': ['legacy-' + username],
         'bon3.kyc_level': ['verified'], 'bon3.has_account': ['true'] }
   }));
   await writeFile(path.join(home, 'data/import/portal-realm.json'), JSON.stringify(realm));
   const free = net.createServer();
   free.listen(0, '127.0.0.1');
   await once(free, 'listening');
   const port = free.address().port;
   await new Promise(resolve => free.close(resolve));
   const base = 'http://127.0.0.1:' + port + '/realms/portal';
   const env = { ...process.env, KEYCLOAK_CLIENT_ID: clientId, KEYCLOAK_CLIENT_SECRET: secret, BON3_KEYCLOAK_PROJECTS: 'shop,branch-only',
      BON3_KEYCLOAK_REGISTRATION_PROJECTS: 'shop', BON3_KEYCLOAK_RECOVERY_PROJECTS: 'shop', BON3_KEYCLOAK_RENAME_PROJECTS: 'shop',
      BON3_SMS_URL: 'https://127.0.0.1:' + gateway.address().port, BON3_SMS_TOKEN: smsToken };
   const args = ['-Xms96m', '-Xmx512m', '-XX:ActiveProcessorCount=3',
      '-Djava.util.concurrent.ForkJoinPool.common.threadFactory=io.quarkus.bootstrap.forkjoin.QuarkusForkJoinWorkerThreadFactory',
      '-Dkc.home.dir=' + home, '-Djboss.server.config.dir=' + path.join(home, 'conf'),
      '-Dkeycloak.theme.dir=' + path.join(home, 'themes'), '-Djavax.net.ssl.trustStore=' + cert,
      '-Djavax.net.ssl.trustStorePassword=' + password, '-cp', path.join(home, 'lib/quarkus-run.jar'),
      'io.quarkus.bootstrap.runner.QuarkusEntryPoint', 'start-dev', '--http-host=127.0.0.1', '--http-port=' + port, '--import-realm'];
   let logs = '';
   const start = options => {
      proc = spawn('java', options, { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      const onOutput = data => { logs = (logs + data.toString()).slice(-14000); };
      proc.stdout.on('data', onOutput);
      proc.stderr.on('data', onOutput);
   };
   start(args);
   const deadline = Date.now() + 185_000;
   let ready = false;
   while (Date.now() < deadline && !ready) {
      if (proc.exitCode === 10) start(['-Dkc.config.built=true', ...args]);
      else if (proc.exitCode != null) throw new Error('Keycloak exited before discovery. ' + logs);
      try { ready = (await fetch(base + '/.well-known/openid-configuration')).status === 200; } catch {}
      if (!ready) await sleep(1000);
   }
   assert.ok(ready, 'discovery timeout: ' + logs);
   const authorization = 'Basic ' + Buffer.from(clientId + ':' + secret).toString('base64');
   const call = (route, body, overrides = {}) => fetch(base + '/bon3/' + route, {
      method: body ? 'POST' : 'GET', headers: { authorization, 'content-type': 'application/json', ...overrides },
      ...(body ? { body: JSON.stringify(body) } : {})
   });
   async function data(route, body, headers) {
      const res = await call(route, body, headers);
      if (!res.ok) throw new Error(route + ' returned ' + res.status + ' ' + await res.text() + '. ' + logs);
      return res.status === 204 ? undefined : (await res.json()).data;
   }
   const grants = params => fetch(base + '/protocol/openid-connect/token', {
      method: 'POST', headers: { authorization }, body: new URLSearchParams(params)
   });
   assert.equal((await call('authz/catalog?project=shop', undefined, { authorization: 'Basic invalid' })).ok, false);
   assert.deepEqual((await data('authz/catalog?project=shop')).page.home, ['read']);
   assert.equal((await call('auth/login', { project: 'shop', username: 'login', password: 'wrong' })).status, 401);
   assert.equal((await call('auth/login', { project: 'shop', username: 'other', password })).status, 401);
   assert.equal((await grants({ grant_type: 'password', username: 'login', password })).ok, false);
   assert.equal((await call('auth/register', { project: 'branch-only', username: 'fresh' })).status, 403);
   assert.equal((await call('auth/password/forgot', { project: 'branch-only' })).status, 403);
   assert.equal((await call('auth/username/forgot', { project: 'branch-only' })).status, 403);
   const login = username => data('auth/login', { project: 'shop', username, password });
   const resender = await login('resender');
   assert.equal((await call('auth/resend', { challenge_id: resender.challenge_id })).status, 429);
   const challenge = await login('login');
   assert.equal(challenge.access_token, undefined);
   const otp = deliveries.get(phones.login);
   const wrong = otp === '00000' ? '00001' : '00000';
   const challenge_id = challenge.challenge_id;
   assert.equal((await call('auth/verify', { challenge_id, otp: wrong })).status, 401);
   const tokens = await data('auth/verify', { challenge_id, otp });
   assert.equal((await call('auth/verify', { challenge_id, otp })).status, 401);
   assert.equal(tokens.subject, 'legacy-login');
   assert.equal(tokens.phone, phones.login);
   const headers = { 'X-Bon3-Access-Token': tokens.access_token };
   const me = await data('me', undefined, headers);
   assert.equal(me.kyc_level, 'verified');
   assert.deepEqual(me.attributes, { has_account: true });
   assert.deepEqual(me.permissions.page.home, ['read']);
   await data('me/check-credentials', { username: 'login', password }, headers);
   assert.equal((await call('me/check-credentials', { username: 'other', password }, headers)).status, 401);
   const refresh = await grants({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token });
   assert.equal(refresh.status, 200);
   const next = await refresh.json();
   const logout = await fetch(base + '/protocol/openid-connect/logout', { method: 'POST', headers: { authorization },
      body: new URLSearchParams({ refresh_token: next.refresh_token }) });
   assert.equal(logout.status, 204);
   assert.equal((await grants({ grant_type: 'refresh_token', refresh_token: next.refresh_token })).ok, false);

   const first = await login('first');
   const forced = await data('auth/verify', { challenge_id: first.challenge_id, otp: deliveries.get(phones.first) });
   assert.equal(forced.access_token, undefined);
   assert.equal(forced.password_change_required, true);
   await data('auth/password/first', { password_change_token: forced.password_change_token, password: 'N3w!' + password });
   const reset = await data('auth/password/forgot', { project: 'shop', phone: phones.reset, national_code: '0013542710' });
   const ticket = await data('auth/password/forgot/verify', { challenge_id: reset.challenge_id, otp: deliveries.get(phones.reset) });
   await data('auth/password/forgot/reset', { reset_token: ticket.reset_token, password: 'N3w!' + password });
   assert.equal((await call('auth/login', { project: 'shop', username: 'reset', password })).status, 401);
   assert.equal((await call('auth/password/forgot/reset', { reset_token: ticket.reset_token, password })).status, 401);
   const rename = await data('auth/username/forgot', { project: 'shop', phone: phones.rename });
   await data('auth/username/forgot/verify', { challenge_id: rename.challenge_id, otp: deliveries.get(phones.rename), username: 'renamed' });
   assert.equal((await call('auth/login', { project: 'shop', username: 'rename', password })).status, 401);
   const registration = await data('auth/register', { project: 'shop', username: 'fresh', mobile: '09120000099',
      national_code: '0013542710', password, password_confirmation: password });
   await data('auth/register/verify', { challenge_id: registration.challenge_id, otp: deliveries.get('09120000099') });
   const blocked = await login('locked');
   const wrongCode = deliveries.get(phones.locked) === '00000' ? '00001' : '00000';
   for (let i = 0; i < 5; i++) assert.equal((await call('auth/verify', { challenge_id: blocked.challenge_id, otp: wrongCode })).status, 401);
   assert.equal((await call('auth/verify', { challenge_id: blocked.challenge_id, otp: deliveries.get(phones.locked) })).status, 401);
   await sleep(31_000);
   await data('auth/resend', { challenge_id: resender.challenge_id });
   const renewed = await data('auth/verify', { challenge_id: resender.challenge_id, otp: deliveries.get(phones.resender) });
   assert.equal(renewed.phone, phones.resender);
   const fresh = await login('fresh');
   const freshTokens = await data('auth/verify', { challenge_id: fresh.challenge_id, otp: deliveries.get('09120000099') });
   assert.equal((await data('me', undefined, { 'X-Bon3-Access-Token': freshTokens.access_token })).kyc_level, 'registered');
});
