import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { startLocal } from './start-local.mjs';

const compose = ['docker', 'compose', '-f', 'docker-compose.yml'];
const steps = [
   ['pnpm', 'install', '--frozen-lockfile'],
   [...compose, 'up', '-d', '--build', 'mongo', 'redis'],
   [...compose, 'run', '--rm', '--no-deps', '-T', 'mongo-init'],
   [
      ...compose,
      'up',
      '--no-recreate',
      '--wait',
      '--wait-timeout',
      '90',
      'mongo',
      'redis'
   ],
   ['pnpm', 'run', 'start:all']
];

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
            checkHost: () => true,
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
