import { readFileSync } from 'node:fs';

// Installs resolve through Nexus npm-group (.npmrc). A local resolution can
// record the npm-hosted tarball URL instead, and a later install then fails
// with ERR_PNPM_TARBALL_URL_MISMATCH. Lockfile entries keep only integrity.
const HOSTED_TARBALL =
   /\btarball:\s*['"]?https:\/\/repo\.fam724\.ir\/repository\/npm-hosted\//;

const file = process.argv[2] ?? 'pnpm-lock.yaml';
const lines = readFileSync(file, 'utf8').split('\n');
const hits = lines
   .map((line, index) => ({ line, number: index + 1 }))
   .filter(({ line }) => HOSTED_TARBALL.test(line));

if (hits.length > 0) {
   for (const { number } of hits) {
      console.error(`${file}:${number} pins an npm-hosted tarball URL`);
   }
   console.error(
      'Remove the tarball field and keep integrity after checking it against npm-group: ' +
         'pnpm view <package>@<version> dist --json --registry=https://repo.fam724.ir/repository/npm-group/'
   );
   process.exitCode = 1;
}
