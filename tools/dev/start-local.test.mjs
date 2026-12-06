import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { startLocal, supportsDevNode } from './start-local.mjs';

const compose = ['docker', 'compose', '-f', 'docker-compose.yml'];
const env = {
   MONGODB_HOSTS: '127.0.0.1:47017',
   S3_ENDPOINT: 'http://127.0.0.1:4900',
   KEYCLOAK_ISSUER_URL: 'http://127.0.0.1:4800/realms/portal'
};
const steps = [
   ['pnpm', 'install', '--frozen-lockfile'],
   [...compose, 'up', '-d', '--build', 'mongo', 'redis', 's3', 'keycloak'],
   [...compose, 'run', '--rm', '--no-deps', '-T', 'mongo-init'],
   [
      ...compose,
      'up',
      '--no-recreate',
      '--wait',
      '--wait-timeout',
      '180',
      'mongo',
      'redis',
      's3',
      'keycloak'
   ],
   [...compose, 'run', '--rm', '--no-deps', '-T', 's3-init'],
   ['pnpm', 'run', 'start:all']
];

test('supports Node 26 for local development and keeps the Node 24 minimum', () => {
   for (const version of ['24.15.0', '26.0.0', '26.14.0']) {
      assert.equal(supportsDevNode(version), true, version);
   }
   for (const version of ['22.22.3', '24.14.9', '25.0.0', '27.0.0']) {
      assert.equal(supportsDevNode(version), false, version);
   }
});

test('check-only checks prerequisites without installing or starting services', async () => {
   const calls = [];
   await startLocal({
      checkOnly: true,
      checkHost: () => calls.push('prerequisites'),
      run: () => assert.fail('check-only attempted to start the stack')
   });
   assert.deepEqual(calls, ['prerequisites']);
});

test('failed prerequisites stop startup before the first command', async () => {
   await assert.rejects(
      startLocal({
         checkHost: async () => {
            throw new Error('Docker is unavailable');
         },
         run: () => assert.fail('startup continued after a failed preflight')
      }),
      /Docker is unavailable/
   );
});

test('awaits prerequisites, install, replica set setup and health before starting apps', async () => {
   const calls = [];
   await startLocal({
      checkHost: async () => {
         await setImmediate();
         calls.push('prerequisites');
         return env;
      },
      run: async (command, args) => {
         calls.push([command, ...args]);
         await setImmediate();
         calls.push('finished');
      }
   });
   assert.deepEqual(calls, [
      'prerequisites',
      ...steps.flatMap(step => [step, 'finished'])
   ]);
});

for (const [index, step] of steps.entries()) {
   test(`propagates a failure running ${step.join(' ')} and skips subsequent steps`, async () => {
      const calls = [];
      const failure = new Error('command failed');
      await assert.rejects(
         startLocal({
            checkHost: () => env,
            run: async (command, args) => {
               calls.push([command, ...args]);
               if (calls.length === index + 1) throw failure;
            }
         }),
         failure
      );
      assert.deepEqual(calls, steps.slice(0, index + 1));
   });
}

test('leaves external identity and object storage services under operator control', async () => {
   const calls = [];
   const external = {
      S3_ENDPOINT: 'https://storage.example',
      KEYCLOAK_ISSUER_URL: 'https://id.example/realms/a'
   };
   await startLocal({
      checkHost: () => external,
      run: (command, args, _capture, environment) => {
         assert.equal(environment, external);
         calls.push(...args);
      }
   });
   for (const name of ['mongo', 'mongo-init', 'keycloak', 's3', 's3-init'])
      assert.ok(!calls.includes(name));
});
