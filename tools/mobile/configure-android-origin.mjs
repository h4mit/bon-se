import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

if (process.env.CAPACITOR_PLATFORM_NAME === 'android') {
   const path = join(
      process.env.CAPACITOR_ROOT_DIR,
      'android/app/src/main/assets/capacitor.config.json'
   );
   const config = JSON.parse(readFileSync(path, 'utf8'));
   const endpoint = new URL(config.server.url);
   if (config.server.url !== endpoint.origin || !config.server.appStartPath) {
      config.server.url = endpoint.origin;
      config.server.appStartPath ??= endpoint.pathname;
      writeFileSync(path, JSON.stringify(config, null, '\t') + '\n');
   }
}
