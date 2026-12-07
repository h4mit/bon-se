import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'dotenv';
import { validateProductionEnvironment } from './validate-production-environment';

const replacements = new Map([
   ['<jwt-secret>', randomBytes(48).toString('base64')],
   ['<gateway-secret>', randomBytes(48).toString('base64')],
   ['<base64-key>', randomBytes(32).toString('base64')],
   ['<client-secret>', randomBytes(32).toString('base64')],
   ['<s3-access-id>', 'fixture-access-id'],
   ['<s3-secret>', randomBytes(32).toString('base64')],
   ['<mongo-username>', 'fixture-user'],
   ['<mongo-password>', randomBytes(32).toString('hex')],
   ['<redis-url>', 'rediss://cache.example.test:6380/0'],
   ['<image-version>', 'fixture-build']
]);

describe('fresh-install environment templates', () => {
   const original = process.env;
   afterEach(() => {
      process.env = original;
   });

   it.each(['development', 'stage', 'production'])(
      'boots with the %s variables after secret injection',
      environment => {
         const file = resolve(
            __dirname,
            '../../../../docs/operations',
            `bon3-control.${environment}.env.example`
         );
         const template = parse(readFileSync(file));
         process.env = Object.fromEntries(
            Object.entries(template).map(([name, value]) => [
               name,
               replacements.get(value) ?? value
            ])
         );
         expect(
            Object.values(process.env).some(value => value?.includes('<'))
         ).toBe(false);
         expect(template.BON3_ENVIRONMENT).toBe(environment);
         expect(template.BON3_AUTH_ISSUER).toBe(`bon3-control-${environment}`);
         expect(template.MONGODB_REPLICA_SET).toBeTruthy();
         expect(template.MONGODB_DB).toMatch(/^bon3_control(?:_|$)/);
         expect(() => validateProductionEnvironment()).not.toThrow();
      }
   );
});
