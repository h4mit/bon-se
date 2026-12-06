import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as util from 'node:util';

const root = fileURLToPath(new URL('../../', import.meta.url));
const compose = ['compose', '-f', 'docker-compose.yml'];

function runCommand(command, args, capture = false) {
   // pnpm may be a .cmd shim on Windows. All arguments here are fixed by this launcher.
   const shim = command === 'pnpm' && process.platform === 'win32';
   const result = spawnSync(
      shim ? 'cmd.exe' : command,
      shim ? ['/d', '/c', command, ...args] : args,
      {
         cwd: root,
         encoding: 'utf8',
         stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit'
      }
   );
   if (result.error || result.status !== 0) {
      const reason =
         result.error?.message ?? result.signal ?? `exit ${result.status}`;
      throw new Error(`${command} ${args.join(' ')} failed (${reason}).`);
   }
   return result.stdout?.trim();
}

function localEnvironment() {
   // Same precedence as the BFF: process environment, local backend file, root .env file.
   const settings = {};
   for (const name of ['.env', '.env/.local/.backend']) {
      const path = resolve(root, name);
      if (statSync(path, { throwIfNoEntry: false })?.isFile()) {
         Object.assign(settings, util.parseEnv(readFileSync(path, 'utf8')));
      }
   }
   return { ...settings, ...process.env };
}

function checkPort(port) {
   return new Promise((accept, reject) => {
      const server = createServer();
      server.once('error', error =>
         reject(
            new Error(`Cannot listen on 127.0.0.1:${port} (${error.code}).`)
         )
      );
      server.listen(port, '127.0.0.1', () => server.close(accept));
   });
}

async function checkPrerequisites() {
   const engine = runCommand(
      'docker',
      ['info', '--format', '{{.OSType}}'],
      true
   );
   if (engine !== 'linux')
      throw new Error('Switch Docker to Linux containers.');
   runCommand('docker', [...compose, 'config', '--quiet']);
   if (
      !runCommand('docker', [...compose, 'up', '--help'], true).includes(
         '--wait-timeout'
      )
   ) {
      throw new Error(
         'Update Docker Compose to a version supporting up --wait-timeout.'
      );
   }

   const [major, minor] = process.versions.node.split('.').map(Number);
   // The frozen dev dependency tree includes packages requiring Node 24.
   if (major !== 24 || minor < 15) {
      throw new Error(
         `Use Node 24.15.0 or later in the 24.x line (current ${process.version}).`
      );
   }
   const { packageManager } = JSON.parse(
      readFileSync(resolve(root, 'package.json'), 'utf8')
   );
   const pnpmVersion = runCommand('pnpm', ['--version'], true);
   if (`pnpm@${pnpmVersion}` !== packageManager) {
      throw new Error(
         `Use ${packageManager} from package.json (current pnpm ${pnpmVersion}).`
      );
   }

   const env = localEnvironment();
   const required = JSON.parse(
      readFileSync(
         resolve(
            root,
            'apps/bon3-control/src/config/required-runtime-variables.json'
         ),
         'utf8'
      )
   );
   const missing = required.filter(name => !env[name]?.trim());
   if (missing.length) {
      throw new Error(
         `Set the required BFF settings in .env/.local/.backend, a root .env file, or the process environment. Missing: ${missing.join(', ')}.`
      );
   }
   if (
      env.BON3_ENVIRONMENT !== 'development' ||
      env.NODE_ENV === 'production'
   ) {
      throw new Error(
         'Supply development BFF settings in .env/.local/.backend, a root .env file, or the process environment. Set BON3_ENVIRONMENT=development and use a non-production NODE_ENV.'
      );
   }
   if (env.BON3_ADMIN_PORT !== '4301') {
      throw new Error(
         'Set BON3_ADMIN_PORT=4301 to match both development frontend proxies.'
      );
   }
   await Promise.all([4200, 4301, 4303].map(checkPort));
}

export async function startLocal({
   checkOnly = false,
   checkHost = checkPrerequisites,
   run = runCommand
} = {}) {
   await checkHost();
   console.info('Local startup prerequisites passed.');
   if (!checkOnly) {
      await run('pnpm', ['install', '--frozen-lockfile']);
      await run('docker', [
         ...compose,
         'up',
         '-d',
         '--build',
         'mongo',
         'redis'
      ]);
      await run('docker', [
         ...compose,
         'run',
         '--rm',
         '--no-deps',
         '-T',
         'mongo-init'
      ]);
      await run('docker', [
         ...compose,
         'up',
         '--no-recreate',
         '--wait',
         '--wait-timeout',
         '90',
         'mongo',
         'redis'
      ]);
      await run('pnpm', ['run', 'start:all']);
   }
}

if (
   process.argv[1] &&
   pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
   try {
      const args = process.argv.slice(2);
      if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
         throw new Error('Usage: node tools/dev/start-local.mjs [--check]');
      }
      await startLocal({ checkOnly: args.includes('--check') });
   } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
   }
}
