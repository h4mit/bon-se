import { randomBytes, randomUUID } from 'node:crypto';
import {
   linkSync,
   mkdirSync,
   readFileSync,
   statSync,
   unlinkSync,
   writeFileSync
} from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as util from 'node:util';
import required from '../../apps/bon3-control/src/config/required-runtime-variables.json' with { type: 'json' };

function readSettings(path) {
   if (statSync(path, { throwIfNoEntry: false })?.isFile()) {
      return util.parseEnv(readFileSync(path, 'utf8'));
   }
   return undefined;
}

export function prepareLocalBackend(
   root,
   processEnv,
   { checkOnly = false } = {}
) {
   const envPath = resolve(root, '.env');
   const localPath = resolve(envPath, '.local', '.backend');
   const providersPath = resolve(dirname(localPath), '.providers');
   const saved = readSettings(envPath) ?? readSettings(localPath);
   const effective = { ...saved, ...processEnv };
   if (
      effective.NODE_ENV === 'production' ||
      (effective.BON3_ENVIRONMENT !== undefined &&
         effective.BON3_ENVIRONMENT !== 'development') ||
      required.every(name => effective[name]?.trim())
   ) {
      return effective;
   }

   const template = readFileSync(
      resolve(root, 'tools/dev/local-backend.env.template'),
      'utf8'
   );
   let target = localPath;
   let source = template;
   if (saved !== undefined) {
      const local = readSettings(localPath);
      // Upgrade only the launcher's original placeholder profile. Deployment files
      // and developer-managed service endpoints need explicit provider settings.
      if (
         !local ||
         local.METAPOD_BASE_URL !== 'https://metapod.invalid' ||
         local.METADOC_BASE_URL !== 'https://metadoc.invalid' ||
         !readFileSync(localPath, 'utf8').startsWith(
            '# Local development with docker-compose.yml.'
         )
      ) {
         return effective;
      }
      if (
         !processEnv.MONGODB_HOSTS &&
         local.MONGODB_HOSTS === '127.0.0.1:27017'
      ) {
         effective.MONGODB_HOSTS = '127.0.0.1:47017';
      }
      target = providersPath;
      const providers = readSettings(target);
      if (providers) return { ...providers, ...effective };
      source = template.slice(
         template.indexOf('# Local identity and object storage containers.')
      );
   }

   const profile = source.replaceAll('<generate>', () =>
      randomBytes(32).toString('base64')
   );
   if (checkOnly) {
      return { ...util.parseEnv(profile), ...effective };
   }

   mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
   const temporary = `${target}.${randomUUID()}.tmp`;
   writeFileSync(temporary, profile, { flag: 'wx', mode: 0o600 });
   try {
      // Publish the complete file once, even if two launchers generate keys concurrently.
      linkSync(temporary, target);
      console.info('Created local development settings in .env/.local/.');
   } catch (error) {
      if (error.code !== 'EEXIST') throw error;
   } finally {
      unlinkSync(temporary);
   }
   return { ...readSettings(target), ...effective };
}
