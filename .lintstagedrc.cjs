// Runs on staged files only, so a commit never reformats or stages
// unrelated work-in-progress elsewhere in the working tree. The pre-commit
// hook passes this file with --config: otherwise lint-staged would also apply
// nested configs, such as the widget-kit template's, which formats its whole
// folder and pulled unrelated files into commits.
module.exports = {
   // Type errors can span files, so the whole project is type-checked once.
   '**/*.{ts,tsx}': () => 'pnpm run ts-check',
   '**/*.{ts,tsx,js,mjs,cjs,html}': [
      'eslint --fix --max-warnings=0 --no-warn-ignored',
      'prettier --write --ignore-unknown'
   ],
   '**/*.{md,json,scss,css,yml,yaml}': 'prettier --write --ignore-unknown',
   // Lockfile entries must not pin npm-hosted tarball URLs (see the script).
   'pnpm-lock.yaml': () => 'node tools/dev/check-lockfile-registry.mjs'
};
