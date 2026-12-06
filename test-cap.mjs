import { execSync } from 'node:child_process';
console.log(
   execSync('APP_PORTAL=metati pnpm exec cap ls', { encoding: 'utf8' })
);
