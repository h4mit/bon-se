import { execSync } from 'node:child_process';
console.log(
   execSync('APP_PORTAL=bon3-partner pnpm exec cap ls', { encoding: 'utf8' })
);
