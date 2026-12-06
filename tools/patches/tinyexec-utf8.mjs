// Fixes UTF-8 decoding in tinyexec (used by lint-staged to run git).
//
// tinyexec decodes every stdout chunk on its own, so a multi-byte character
// (e.g. Persian text) split across two chunks becomes U+FFFD. Chunk
// boundaries differ between runs, so lint-staged's before/after
// `git diff` comparison sees unchanged Persian files as "modified by tasks"
// and `git add`s unrelated, unstaged work into the commit.
//
// The patch collects the raw buffers and decodes once. It is idempotent and
// fails loudly when tinyexec changes, so an upgrade is reviewed instead of
// silently losing the fix. Remove it once tinyexec ships the fix upstream.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
let target;
try {
   target = join(
      dirname(require.resolve('tinyexec/package.json')),
      'dist',
      'main.mjs'
   );
} catch {
   // tinyexec is not installed (e.g. production-only install): nothing to do.
   process.exit(0);
}

const original =
   'for await (const chunk of stream) output += chunk.toString();\n\t} catch {}\n\treturn output;';
const patched =
   'for await (const chunk of stream) chunks.push(Buffer.from(chunk));\n\t} catch {}\n\treturn Buffer.concat(chunks).toString();';
const declOriginal = 'async function readStream(stream) {\n\tlet output = "";';
const declPatched = 'async function readStream(stream) {\n\tconst chunks = [];';

const source = readFileSync(target, 'utf8');
if (source.includes(patched)) process.exit(0);
if (!source.includes(original) || !source.includes(declOriginal)) {
   console.error(
      `tinyexec-utf8: ${target} changed; review tools/patches/tinyexec-utf8.mjs`
   );
   process.exit(1);
}
writeFileSync(
   target,
   source.replace(declOriginal, declPatched).replace(original, patched)
);
