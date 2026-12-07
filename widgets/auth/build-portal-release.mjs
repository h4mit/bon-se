import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../../', import.meta.url));
const output = resolve(workspace, 'dist/bon3-bank/managed-auth');
const temporary = await mkdtemp(join(tmpdir(), 'bon3-bank-auth-'));
const project = join(temporary, 'widget');
const id = 'bon3-bank-identity';
const version = '1.0.0';

try {
   execFileSync(
      process.execPath,
      [
         join(workspace, 'tools/widget-kit/create-widget.mjs'),
         '--name',
         id,
         '--version',
         version,
         '--display-name',
         'Bon3 Bank',
         '--description',
         'Bon3 Bank portal authentication',
         '--kind',
         'authentication',
         '--scope',
         'bon3',
         '--template',
         'angular-routing',
         '--out',
         project
      ],
      { cwd: workspace, stdio: ['ignore', 'inherit', 'inherit'] }
   );
   const options = { cwd: project, stdio: 'inherit' };
   execFileSync('pnpm', ['install', '--frozen-lockfile'], options);
   execFileSync('pnpm', ['run', 'build'], options);
   await mkdir(output, { recursive: true });
   for (const suffix of ['fa.js', 'en.js', 'release.json']) {
      const file = `${id}-${version}.${suffix}`;
      await cp(join(project, 'release', file), join(output, file));
   }
   console.log(output);
} finally {
   await rm(temporary, { recursive: true, force: true });
}
