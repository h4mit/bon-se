import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { portals } from '../portals.mjs';
import { connectControl } from './control.mjs';
import { registerPortal, publishPages } from './catalog.mjs';
import { loadReleases, publishReleases } from './releases.mjs';

const directory =
   process.env.BANK_DEMO_BUILD_DIR ||
   fileURLToPath(new URL('../../../dist/bon3-bank/', import.meta.url));
const selected = portals.filter(portal =>
   ['bon3-neo', 'bon3-onyx'].includes(portal.id)
);
const manifest = JSON.parse(
   await readFile(join(directory, 'releases.json'), 'utf8')
);
const releases = await loadReleases(directory, selected);
const authentication = releases.find(item => item.kind === 'authentication');
const api = await connectControl();

try {
   await publishReleases(api, releases);
   for (const portal of selected) {
      await registerPortal(api, portal, authentication.widgetId);
      await publishPages(api, portal, manifest);
      console.log(portal.id + ' — ' + portal.pages.length + ' managed pages');
   }
} finally {
   await api('POST', 'auth/logout', {});
}
