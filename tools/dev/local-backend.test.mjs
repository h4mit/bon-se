import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import {
   copyFileSync,
   existsSync,
   mkdirSync,
   mkdtempSync,
   readFileSync,
   rmSync,
   writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { parseEnv, promisify } from 'node:util';
import required from '../../apps/bon3-control/src/config/required-runtime-variables.json' with { type: 'json' };
import { prepareLocalBackend } from './local-backend.mjs';

const secretNames = [
   'BON3_AUTH_SECRET',
   'BON3_GATEWAY_SHARED_SECRET',
   'BON3_TOKEN_ENCRYPTION_KEY',
   'S3_SECRET_ACCESS_KEY',
   'KEYCLOAK_CLIENT_SECRET',
   'KC_BOOTSTRAP_ADMIN_PASSWORD'
];

function checkout(t) {
   const root = mkdtempSync(join(tmpdir(), 'bon3-local-backend-'));
   t.after(() => rmSync(root, { recursive: true, force: true }));
   const target = join(root, 'tools/dev/local-backend.env.template');
   mkdirSync(dirname(target), { recursive: true });
   copyFileSync(
      new URL('./local-backend.env.template', import.meta.url),
      target
   );
   return { root, backend: join(root, '.env', '.local', '.backend') };
}

test('first start provisions the backend for this checkout and subsequent starts reuse its secrets', async t => {
   const { root, backend } = checkout(t);
   const settings = await prepareLocalBackend(root, {});
   const original = readFileSync(backend, 'utf8');
   const stored = parseEnv(original);
   for (const key of required) {
      assert.ok(stored[key]?.trim() && stored[key] === settings[key], key);
   }
   assert.equal(settings.BON3_ENVIRONMENT, 'development');
   assert.equal(settings.MONGODB_HOSTS, '127.0.0.1:47017');
   assert.equal(settings.MONGODB_REPLICA_SET, 'rs0');
   assert.equal(new URL(settings.REDIS_URL).host, '127.0.0.1:6379');
   assert.equal(settings.S3_ENDPOINT, 'http://127.0.0.1:4900');
   assert.equal(
      settings.KEYCLOAK_ISSUER_URL,
      'http://127.0.0.1:4800/realms/portal'
   );
   const vaultKey = Buffer.from(settings.BON3_TOKEN_ENCRYPTION_KEY, 'base64');
   assert.equal(vaultKey.length, 32);
   assert.ok(
      vaultKey.toString('base64') === settings.BON3_TOKEN_ENCRYPTION_KEY
   );
   assert.equal(
      new Set(secretNames.map(key => settings[key])).size,
      secretNames.length
   );

   const restart = await prepareLocalBackend(root, {});
   assert.ok(readFileSync(backend, 'utf8') === original);
   const other = await prepareLocalBackend(checkout(t).root, {});
   for (const key of secretNames) {
      assert.ok(restart[key] === settings[key], key);
      assert.ok(other[key] !== settings[key], key);
   }
});

test('check-only validates a prospective development profile without creating it', async t => {
   const { root } = checkout(t);
   const settings = await prepareLocalBackend(root, {}, { checkOnly: true });
   assert.ok(required.every(name => settings[name]?.trim()));
   assert.equal(existsSync(join(root, '.env')), false);
});

test('simultaneous first launches read the same complete profile', async t => {
   const { root, backend } = checkout(t);
   const check = `
      import { createHash } from 'node:crypto';
      const { prepareLocalBackend } = await import(process.argv[1]);
      const settings = await prepareLocalBackend(process.argv[2], {});
      const keys = JSON.parse(process.argv[3]);
      if (keys.some(name => !settings[name]?.trim())) process.exit(1);
      console.log(createHash('sha256').update(settings.BON3_TOKEN_ENCRYPTION_KEY).digest('hex'));
   `;
   const args = [
      '--input-type=module',
      '--eval',
      check,
      new URL('./local-backend.mjs', import.meta.url).href,
      root,
      JSON.stringify(required)
   ];
   const launch = promisify(execFile);
   const results = await Promise.all(
      Array.from({ length: 4 }, () => launch(process.execPath, args))
   );
   const digests = results.map(result =>
      result.stdout.trim().split(/\r?\n/).at(-1)
   );
   assert.match(digests[0], /^[a-f0-9]{64}$/);
   assert.equal(new Set(digests).size, 1);
   const stored = parseEnv(readFileSync(backend, 'utf8'));
   assert.ok(required.every(name => stored[name]?.trim()));
});

for (const relative of ['.env', '.env/.local/.backend']) {
   test(`preserves a partial caller-owned ${relative} and gives process values precedence`, async t => {
      const { root } = checkout(t);
      const filename = join(root, relative);
      const original =
         '# supplied by developer\nSERVICE_MENU_CACHE_TTL_SECONDS=411\n';
      mkdirSync(dirname(filename), { recursive: true });
      writeFileSync(filename, original);
      const settings = await prepareLocalBackend(root, {
         SERVICE_MENU_CACHE_TTL_SECONDS: '412'
      });
      assert.equal(settings.SERVICE_MENU_CACHE_TTL_SECONDS, '412');
      assert.equal(settings.BON3_AUTH_SECRET, undefined);
      assert.equal(readFileSync(filename, 'utf8'), original);
   });
}

test('keeps a complete injected environment in memory', async t => {
   const { root } = checkout(t);
   const injected = await prepareLocalBackend(checkout(t).root, {});
   const settings = await prepareLocalBackend(root, injected);
   assert.ok(required.every(name => settings[name] === injected[name]));
   assert.equal(existsSync(join(root, '.env')), false);
});

test('process-only settings override generated values without being saved', async t => {
   const { root, backend } = checkout(t);
   const provided = 'supplied-for-this-process-only';
   const settings = await prepareLocalBackend(root, {
      BON3_AUTH_SECRET: provided
   });
   assert.ok(settings.BON3_AUTH_SECRET === provided);
   assert.equal(readFileSync(backend, 'utf8').includes(provided), false);
});

for (const environment of [
   { BON3_ENVIRONMENT: 'stage' },
   { BON3_ENVIRONMENT: 'production' },
   { NODE_ENV: 'production' }
]) {
   test(`refuses to provision a development file for ${JSON.stringify(environment)}`, async t => {
      const { root } = checkout(t);
      assert.deepEqual(
         await prepareLocalBackend(root, environment),
         environment
      );
      assert.equal(existsSync(join(root, '.env')), false);
   });
}

test('adds local providers to a generated legacy profile and keeps its secrets', t => {
   const { root, backend } = checkout(t);
   mkdirSync(dirname(backend), { recursive: true });
   const original =
      '# Local development with docker-compose.yml. The launcher generates each key once.\nMONGODB_HOSTS=127.0.0.1:27017\nMETAPOD_BASE_URL=https://metapod.invalid\nMETADOC_BASE_URL=https://metadoc.invalid\nBON3_AUTH_SECRET=existing\n';
   writeFileSync(backend, original);
   const preview = prepareLocalBackend(root, {}, { checkOnly: true });
   assert.ok(preview.KEYCLOAK_CLIENT_SECRET);
   assert.equal(preview.MONGODB_HOSTS, '127.0.0.1:47017');
   assert.equal(
      prepareLocalBackend(
         root,
         { MONGODB_HOSTS: 'db:27100' },
         { checkOnly: true }
      ).MONGODB_HOSTS,
      'db:27100'
   );
   assert.equal(existsSync(join(dirname(backend), '.providers')), false);
   const settings = prepareLocalBackend(root, {});
   assert.equal(settings.BON3_AUTH_SECRET, 'existing');
   assert.equal(
      settings.KEYCLOAK_CLIENT_SECRET,
      prepareLocalBackend(root, {}).KEYCLOAK_CLIENT_SECRET
   );
   assert.equal(readFileSync(backend, 'utf8'), original);
});
