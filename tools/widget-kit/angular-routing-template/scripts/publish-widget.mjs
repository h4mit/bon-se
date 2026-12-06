#!/usr/bin/env node

import {
   cpSync,
   existsSync,
   mkdirSync,
   readFileSync,
   writeFileSync
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const command = process.argv[2];

if (command === 'bump') {
   bump(process.argv[3] ?? 'patch');
} else if (command === 'pack') {
   pack();
} else {
   throw new Error('Usage: publish-widget.mjs <bump patch|minor|major|pack>');
}

function bump(type) {
   if (!['patch', 'minor', 'major'].includes(type)) {
      throw new Error(`Invalid bump type "${type}"`);
   }

   const packagePath = join(root, 'package.json');
   const packageLockPath = join(root, 'package-lock.json');
   const manifestPath = join(root, 'widget.manifest.json');
   const packageJson = readJson(packagePath);
   const manifest = readJson(manifestPath);

   if (packageJson.version !== manifest.version) {
      throw new Error('package.json and widget.manifest.json versions differ');
   }

   const oldVersion = packageJson.version;
   const widgetName = getWidgetName(manifest);
   const expectedOldWidgetId = `${widgetName}-${oldVersion}`;
   if (manifest.widgetId !== expectedOldWidgetId) {
      throw new Error(`widgetId must match ${expectedOldWidgetId} before bump`);
   }
   const [major, minor, patch] = oldVersion.split('.').map(Number);
   const newVersion =
      type === 'major'
         ? `${major + 1}.0.0`
         : type === 'minor'
           ? `${major}.${minor + 1}.0`
           : `${major}.${minor}.${patch + 1}`;

   packageJson.version = newVersion;
   manifest.version = newVersion;
   manifest.widgetId = `${widgetName}-${newVersion}`;
   writeJson(packagePath, packageJson, 3);
   writeJson(manifestPath, manifest, 3);
   if (existsSync(packageLockPath)) {
      const packageLock = readJson(packageLockPath);
      packageLock.version = newVersion;
      if (packageLock.packages?.['']) {
         packageLock.packages[''].version = newVersion;
      }
      writeJson(packageLockPath, packageLock, 3);
   }
   console.log(`Version bumped: ${oldVersion} → ${newVersion}`);
}

function pack() {
   const packageJson = readJson(join(root, 'package.json'));
   const manifest = readJson(join(root, 'widget.manifest.json'));
   const distRelease = readJson(join(root, 'dist/widget-release.json'));

   if (
      packageJson.version !== manifest.version ||
      manifest.version !== distRelease.version
   ) {
      throw new Error('Package, manifest, and built release versions differ');
   }
   if (manifest.widgetId !== distRelease.widgetId) {
      throw new Error('Manifest and built release widgetId differ');
   }
   const expectedWidgetId = `${getWidgetName(manifest)}-${manifest.version}`;
   if (manifest.widgetId !== expectedWidgetId) {
      throw new Error(`widgetId must match ${expectedWidgetId}`);
   }

   const prefix = manifest.widgetId;
   const output = join(root, 'release');
   mkdirSync(output, { recursive: true });

   for (const [source, target] of [
      ['dist/fa/index.js', `${prefix}.fa.js`],
      ['dist/en/index.js', `${prefix}.en.js`],
      ['dist/widget-release.json', `${prefix}.release.json`]
   ]) {
      cpSync(join(root, source), join(output, target));
   }

   console.log(`Packed ${prefix} to ${output}`);
}

function getWidgetName(manifest) {
   if (!/^b3w-[a-z0-9-]+$/.test(manifest.elementTag)) {
      throw new Error('elementTag must look like b3w-loan-overview');
   }
   return manifest.elementTag.replace(/^b3w-/, '');
}

function readJson(path) {
   return JSON.parse(readFileSync(path, 'utf8'));
}

function writeJson(path, value, spaces) {
   writeFileSync(path, `${JSON.stringify(value, null, spaces)}\n`);
}
