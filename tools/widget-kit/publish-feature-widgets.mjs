#!/usr/bin/env node

import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const output = join(root, 'uploads/widgets');
const widgets = [
   'account-balance',
   'quick-stats',
   'recent-transactions',
   'transfer'
];

mkdirSync(output, { recursive: true });

for (const name of widgets) {
   const repository = join(root, `${name}-widget`);
   const manifest = JSON.parse(
      readFileSync(join(repository, 'widget.manifest.json'), 'utf8')
   );
   // Widget repositories are independent; build each with the package manager
   // its lockfile belongs to.
   const packageManager = existsSync(join(repository, 'pnpm-lock.yaml'))
      ? 'pnpm'
      : 'npm';
   const result = spawnSync(packageManager, ['run', 'build'], {
      cwd: repository,
      stdio: 'inherit'
   });
   if (result.status !== 0) process.exit(result.status ?? 1);

   for (const locale of ['fa', 'en']) {
      const source = join(repository, 'dist', locale, 'index.js');
      if (!existsSync(source)) {
         throw new Error(`Missing localized artifact: ${source}`);
      }
      cpSync(source, join(output, `${name}-${manifest.version}.${locale}.js`));
   }

   const metadata = [
      ['widget.manifest.json', 'manifest.json'],
      ['widget-release.json', 'release.json']
   ];
   for (const [sourceName, outputSuffix] of metadata) {
      const source = join(repository, 'dist', sourceName);
      if (!existsSync(source)) {
         throw new Error(`Missing widget metadata: ${source}`);
      }
      cpSync(
         source,
         join(output, `${name}-${manifest.version}.${outputSuffix}`)
      );
   }
}

console.log(
   `Published ${widgets.length} localized widgets with metadata to ${output}`
);
