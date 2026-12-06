import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const baseline = JSON.parse(
   readFileSync(
      new URL('./template-size-baseline.json', import.meta.url),
      'utf8'
   )
);
const manifest = JSON.parse(readFileSync('widget.manifest.json', 'utf8'));
if (manifest.elementTag !== baseline.elementTag) {
   console.log(
      'Starter size comparison applies only to the original template; initialized widgets use their artifact budgets.'
   );
} else {
   for (const [locale, before] of Object.entries(baseline.locales)) {
      const after = statSync(`dist/${manifest.locales[locale]}`).size;
      assert.ok(
         after < before,
         `${locale}: ${after} bytes must be smaller than the ${before}-byte Teyf ${baseline.teyfVersion} starter`
      );
      console.log(
         `${locale}: ${before} -> ${after} bytes (${before - after} bytes smaller)`
      );
   }
}
