import { readFileSync } from 'node:fs';

// Registry tarballs should resolve through each installation's configured
// registry. Keep their integrity hashes portable between environments.
const pinnedRegistryTarball = /\btarball:\s*['"]?https?:\/\/(?!registry\.npmjs\.org\/)[^\s/'"]+\/[^\s'"},]*\/-\//i;
const file = process.argv[2] ?? 'pnpm-lock.yaml';
const lines = readFileSync(file, 'utf8').split('\n');
for (const [index, line] of lines.entries()) {
   if (pinnedRegistryTarball.test(line)) {
      console.error(`${file}:${index + 1} pins a registry-specific tarball. Verify the package version, preserve integrity and remove its tarball field.`);
      process.exitCode = 1;
   }
}
