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
