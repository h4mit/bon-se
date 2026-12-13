import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildOneWidget } from './build-one.mjs';
import { buildPresentation } from './presentation.mjs';
import { widgets } from './catalog.mjs';

const dest = fileURLToPath(new URL('../../dist/bon3-bank', import.meta.url));
await mkdir(dest, { recursive: true });
await buildPresentation(dest);
const releases = {};
for (const widget of widgets) {
   releases[widget.key] = await buildOneWidget(widget, dest);
}
await writeFile(
   join(dest, 'releases.json'),
   JSON.stringify(releases, null, 2) + '\n'
);
console.log('Built ' + widgets.length + ' Bon3 Bank widgets.');
