import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import required from '../../apps/bon3-control/src/config/required-runtime-variables.json' with { type: 'json' };
import { prepareLocalBackend } from './local-backend.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const compose = ['compose', '-f', 'docker-compose.yml'];

function runCommand(command, args, capture = false, env = process.env) {
   // pnpm may be a .cmd shim on Windows. All arguments here are fixed by this launcher.
   const shim = command === 'pnpm' && process.platform === 'win32';
   const result = spawnSync(
      shim ? 'cmd.exe' : command,
      shim ? ['/d', '/c', command, ...args] : args,
      {
         cwd: root,
         env,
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

// The full development install includes packages requiring Node 24 or later.
export function supportsDevNode(version) {
   const [major, minor] = version.split('.').map(Number);
   return (major === 24 && minor >= 15) || major === 26;
}

async function checkPrerequisites({ checkOnly }) {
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

   if (!supportsDevNode(process.versions.node)) {
      throw new Error(
         `Use Node 24.15.0 or later in the 24.x line, or Node 26.x (current ${process.version}).`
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

   const env = prepareLocalBackend(root, process.env, { checkOnly });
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
   return env;
}

export async function startLocal({
   checkOnly = false,
   checkHost = checkPrerequisites,
   run = runCommand
} = {}) {
   const env = await checkHost({ checkOnly });
   console.info('Local startup prerequisites passed.');
   if (!checkOnly) {
      const localPort = /^127\.0\.0\.1:(\d+)$/.exec(env.MONGODB_HOSTS)?.[1];
      const services = localPort ? ['mongo', 'redis'] : ['redis'];
      if (localPort) env.BON3_DEV_MONGO_PORT = localPort;
      const localS3 = env.S3_ENDPOINT === 'http://127.0.0.1:4900';
      if (localS3) services.push('s3');
      if (env.KEYCLOAK_ISSUER_URL === 'http://127.0.0.1:4800/realms/portal') {
         services.push('keycloak');
      }
      await run('pnpm', ['install', '--frozen-lockfile'], false, env);
      await run(
         'docker',
         [...compose, 'up', '-d', '--build', ...services],
         false,
         env
      );
      if (localPort) {
         await run(
            'docker',
            [...compose, 'run', '--rm', '--no-deps', '-T', 'mongo-init'],
            false,
            env
         );
      }
      await run(
         'docker',
         [
            ...compose,
            'up',
            '--no-recreate',
            '--wait',
            '--wait-timeout',
            '180',
            ...services
         ],
         false,
         env
      );
      if (localS3) {
         await run(
            'docker',
            [...compose, 'run', '--rm', '--no-deps', '-T', 's3-init'],
            false,
            env
         );
      }
      await run('pnpm', ['run', 'start:all'], false, env);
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
