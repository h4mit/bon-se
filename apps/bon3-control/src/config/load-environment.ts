import { config } from 'dotenv';
import { resolve } from 'node:path';

const workspaceRoot = process.cwd();

config({
   path: [
      resolve(workspaceRoot, '.env/.local/.backend'),
      resolve(workspaceRoot, '.env')
   ],
   quiet: true
});

if (
   process.env.BON3_ENVIRONMENT === 'development' &&
   process.env.NODE_ENV !== 'production'
) {
   config({
      path: resolve(workspaceRoot, '.env/.local/.providers'),
      quiet: true
   });
}
