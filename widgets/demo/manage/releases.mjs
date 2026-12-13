import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { widgets } from '../catalog.mjs';

const identity = 'bon3-bank-identity-1.0.0';
const sri = bytes =>
   'sha256-' + createHash('sha256').update(bytes).digest('base64');

export async function loadReleases(directory, portals) {
   const manifest = JSON.parse(
      await readFile(join(directory, 'releases.json'), 'utf8')
   );
   const needed = new Set(
      portals.flatMap(portal => portal.pages.flatMap(page => page.rows.flat()))
   );
   const releases = [];
   for (const key of needed) {
      const record = manifest[key],
         descriptor = widgets.find(widget => widget.key === key);
      if (!record || !descriptor) throw new Error('Missing widget ' + key);
      const bytes = await readFile(join(directory, key + '.js'));
      if (sri(bytes) !== record.integrity)
         throw new Error('Rebuild changed widget ' + key);
      releases.push({
         widgetId: record.widgetId,
         version: record.version,
         elementTag: record.elementTag,
         displayName: descriptor.title,
         kind: 'content',
         files: { build: bytes }
      });
   }
   const prefix = join(directory, 'managed-auth', identity);
   const metadata = await readFile(prefix + '.release.json');
   const source = JSON.parse(metadata);
   const build = await readFile(prefix + '.en.js'),
      fa = await readFile(prefix + '.fa.js');
   if (
      source.widgetId !== identity ||
      source.kind !== 'authentication' ||
      sri(build) !== source.integrity?.en ||
      sri(fa) !== source.integrity?.fa
   ) {
      throw new Error(
         'Invalid managed authentication release. Run build:managed-auth.'
      );
   }
   releases.push({
      widgetId: identity,
      version: source.version,
      elementTag: source.elementTag,
      displayName: 'ورود بن سه',
      kind: 'authentication',
      files: { build, fa, metadata }
   });
   return releases;
}

async function upload(api, release, artifact, suffix) {
   const form = new FormData();
   for (const key of ['widgetId', 'version', 'kind'])
      form.set(key, release[key]);
   form.set(
      'artifact',
      new Blob([artifact], {
         type: suffix.endsWith('.json')
            ? 'application/json'
            : 'application/javascript'
      }),
      release.widgetId + suffix
   );
   const saved = await api('POST', 'admin/widget-release/upload', form);
   if (saved.integrity !== sri(artifact))
      throw new Error('Stored widget integrity mismatch');
   return saved;
}

export async function publishReleases(api, releases) {
   const existing = await api('GET', 'admin/widget-release');
   const versions = await api('GET', 'admin/widget-version');
   for (const release of releases) {
      const { files, ...fields } = release;
      const match = existing.find(
         item =>
            item.widgetId === release.widgetId &&
            item.version === release.version
      );
      const version = versions.find(item => item.widgetId === release.widgetId);
      if (version && version.version !== release.version)
         throw new Error('Different version selected: ' + release.widgetId);
      if (match) {
         if (
            match.integrity !== sri(files.build) ||
            match.status !== 'active' ||
            match.elementTag !== release.elementTag ||
            (files.fa && match.integrityFa !== sri(files.fa)) ||
            (files.metadata && match.metadataIntegrity !== sri(files.metadata))
         ) {
            throw new Error('Existing release differs: ' + release.widgetId);
         }
      } else {
         const primary = await upload(
            api,
            release,
            files.build,
            files.fa ? '.en.js' : '.js'
         );
         const data = {
            ...fields,
            artifactKey: primary.artifactKey,
            buildUrl: primary.buildUrl,
            integrity: primary.integrity,
            channel: 'stable',
            status: 'active',
            rolloutPercent: 100
         };
         if (files.fa) {
            const fa = await upload(api, release, files.fa, '.fa.js');
            const metadata = await upload(
               api,
               release,
               files.metadata,
               '.release.json'
            );
            Object.assign(data, {
               buildUrlFa: fa.buildUrl,
               integrityFa: fa.integrity,
               artifactKeyFa: fa.artifactKey,
               metadataUrl: metadata.buildUrl,
               metadataIntegrity: metadata.integrity,
               metadataArtifactKey: metadata.artifactKey
            });
         }
         await api('POST', 'admin/widget-release', data);
      }
      if (!version)
         await api('POST', 'admin/widget-version', {
            widgetId: release.widgetId,
            version: release.version
         });
   }
}
