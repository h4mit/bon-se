#!/usr/bin/env node
/**
 * Keeps the files the widget kit owns identical to the kit.
 *
 * A widget receives kit files only by merging widget-kit main. This check
 * finds the kit commit the widget has merged (merge-base with the kit ref)
 * and fails when a kit-owned file differs from that commit, so a widget
 * branch cannot weaken a gate, the build or the host contract. Widgets change
 * these files only by merging a newer kit.
 *
 * Usage: node scripts/verify-kit-files.mjs [kit-ref] [--require-latest] [--fix]
 *   kit-ref           widget-kit main: `refs/kit/main` in CI, otherwise
 *                     WIDGET_KIT_REF or the `upstream/main` remote branch.
 *   --require-latest  also fail when the widget has not merged <kit-ref>.
 *   --fix             restore the kit-owned files from the merged kit commit
 *                     (also while a kit merge is in progress) and stage them.
 *
 * Widget-owned extension points: eslint.widget.mjs (may only add rules or
 * raise severities), src/widget-test-setup.ts, e2e/lighthouse-routes.json,
 * proxy.local.conf.json (gitignored).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Paths (exact or `dir/**`) the kit owns. */
export const KIT_OWNED = [
   '.agents/skills/**',
   '.claude/skills/**',
   '.gitattributes',
   '.gitlab-ci.yml',
   '.husky/**',
   '.lintstagedrc.mjs',
   '.npmrc',
   '.prettierignore',
   '.prettierrc',
   'AGENTS.md',
   'commitlint.config.mjs',
   'eslint.config.mjs',
   'lighthouserc.cjs',
   'playwright.config.ts',
   'pnpm-workspace.yaml',
   'projects/widget/src/lib/widget-contract.ts',
   'projects/widget/src/lib/widget-dev-auth.interceptor.ts',
   'projects/widget/src/lib/widget-theme.service.spec.ts',
   'projects/widget/src/lib/widget-theme.service.ts',
   'scripts/check-dependencies.d.mts',
   'scripts/check-dependencies.mjs',
   'scripts/check-bon3-rules.d.mts',
   'scripts/check-bon3-rules.mjs',
   'scripts/check-template-size.mjs',
   'scripts/deduplicate-inline-assets.d.mts',
   'scripts/deduplicate-inline-assets.mjs',
   'scripts/init-widget.mjs',
   'scripts/select-starter.mjs',
   'scripts/localize-widget.mjs',
   'scripts/publish-artifacts.sh',
   'scripts/publish-widget.mjs',
   'scripts/template-size-baseline.json',
   'scripts/validate-widget.mjs',
   'scripts/verify-kit-files.mjs',
   'src/assets.d.ts',
   'src/authentication-release.spec.ts',
   'src/preview-auth-session.spec.ts',
   'src/preview-auth-session.ts',
   'src/deduplicate-inline-assets.spec.ts',
   'src/dependency-boundary.spec.ts',
   'src/bon3-rules.spec.ts',
   'src/preview-shell.spec.ts',
   'src/preview-shell.ts',
   'src/preview-theme-host.spec.ts',
   'src/preview-theme-host.ts',
   'src/test-setup.spec.ts',
   'src/test-setup.ts',
   'src/vite-main.ts',
   'src/widget-memory-location-strategy.spec.ts',
   'src/widget-memory-location-strategy.ts',
   'tsconfig.app.json',
   'tsconfig.json',
   'tsconfig.spec.json',
   'tsconfig.vite.json',
   'vite.config.ts'
];

/** @param {string} path */
export function isKitOwned(path) {
   return KIT_OWNED.some(pattern =>
      pattern.endsWith('/**')
         ? path.startsWith(pattern.slice(0, -2))
         : path === pattern
   );
}

/**
 * @param {Map<string, string>} kit path -> blob id at the merged kit commit
 * @param {Map<string, string>} widget path -> blob id at the widget HEAD
 * @returns {{ path: string; problem: 'missing' | 'changed' }[]}
 */
export function compareKitFiles(kit, widget) {
   const problems = [];
   for (const [path, blob] of [...kit].sort(([a], [b]) => a.localeCompare(b))) {
      if (!isKitOwned(path)) continue;
      const actual = widget.get(path);
      if (actual === undefined) problems.push({ path, problem: 'missing' });
      else if (actual !== blob) problems.push({ path, problem: 'changed' });
   }
   return /** @type {{ path: string; problem: 'missing' | 'changed' }[]} */ (
      problems
   );
}

/** Severity number of an ESLint rule entry (`'error'`, `2`, `['warn', ...]`). */
export function severity(entry) {
   const level = Array.isArray(entry) ? entry[0] : entry;
   if (level === 'error' || level === 2) return 2;
   if (level === 'warn' || level === 1) return 1;
   return 0;
}

/**
 * eslint.widget.mjs may add rules and raise severities; it may not turn a kit
 * rule down or change the options of a rule the kit enables.
 * @param {Record<string, unknown>} kitRules
 * @param {Record<string, unknown>} widgetRules
 * @returns {string[]} rule names the widget weakened
 */
export function weakenedRules(kitRules, widgetRules) {
   return Object.entries(kitRules)
      .filter(([name, entry]) => {
         if (severity(entry) === 0) return false;
         const widgetEntry = widgetRules[name];
         if (severity(widgetEntry) < severity(entry)) return true;
         const options = value =>
            JSON.stringify(Array.isArray(value) ? value.slice(1) : []);
         return options(widgetEntry) !== options(entry);
      })
      .map(([name]) => name)
      .sort();
}

function git(...args) {
   return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function tree(ref) {
   const files = new Map();
   const output = git('ls-tree', '-r', '--full-tree', ref);
   for (const line of output.split('\n').filter(Boolean)) {
      const [meta, path] = line.split('\t');
      files.set(path, meta.split(' ')[2]);
   }
   return files;
}

/** Tracked lint inputs that eslint.widget.mjs (but not the kit) ignores. */
function ignoredByWidget(files) {
   const script = `
      const { createRequire } = require('node:module');
      const requireFromWidget = createRequire(process.cwd() + '/package.json');
      const { ESLint } = requireFromWidget('eslint');
      const eslint = new ESLint();
      Promise.all(${JSON.stringify(files)}.map(async file =>
         (await eslint.isPathIgnored(file)) ? file : null
      )).then(result => process.stdout.write(JSON.stringify(result.filter(Boolean))));
   `;
   const run = kitOnly => {
      const result = spawnSync(process.execPath, ['-e', script], {
         encoding: 'utf8',
         env: { ...process.env, B3W_ESLINT_KIT_ONLY: kitOnly ? '1' : '' }
      });
      if (result.status !== 0) throw new Error(result.stderr);
      return new Set(JSON.parse(result.stdout));
   };
   const kit = run(true);
   return [...run(false)].filter(file => !kit.has(file));
}

/** Resolved rules for a file, with or without eslint.widget.mjs. */
function eslintRules(file, kitOnly) {
   const script = `
      const { createRequire } = require('node:module');
      const requireFromWidget = createRequire(process.cwd() + '/package.json');
      const { ESLint } = requireFromWidget('eslint');
      new ESLint().calculateConfigForFile(${JSON.stringify(file)}).then(config =>
         process.stdout.write(JSON.stringify(config?.rules ?? {}))
      );
   `;
   const result = spawnSync(process.execPath, ['-e', script], {
      encoding: 'utf8',
      env: { ...process.env, B3W_ESLINT_KIT_ONLY: kitOnly ? '1' : '' }
   });
   if (result.status !== 0) {
      throw new Error(`ESLint could not resolve ${file}:\n${result.stderr}`);
   }
   return JSON.parse(result.stdout);
}

function checkEslintExtension() {
   if (!existsSync('eslint.widget.mjs')) return [];
   if (!existsSync('node_modules/eslint')) {
      console.warn(
         '⚠ eslint.widget.mjs not checked: dependencies are not installed'
      );
      return [];
   }
   const samples = git('ls-files', 'projects/widget/src', 'src', 'e2e')
      .split('\n')
      .filter(path => /\.(ts|html)$/.test(path));
   const hidden = ignoredByWidget(
      git('ls-files')
         .split('\n')
         .filter(path => /\.(ts|html|mjs|cjs|js)$/.test(path))
   );
   if (hidden.length > 0) {
      return [
         `eslint.widget.mjs ignores ${hidden.length} tracked file(s) the kit lints, e.g. ${hidden.slice(0, 3).join(', ')}`
      ];
   }
   const pick = test => samples.find(test);
   const files = [
      pick(path => path.endsWith('.ts') && !path.endsWith('.spec.ts')),
      pick(path => path.endsWith('.spec.ts')),
      pick(path => path.endsWith('.html')),
      pick(path => path.startsWith('e2e/'))
   ].filter(Boolean);
   const weakened = new Map();
   for (const file of files) {
      for (const rule of weakenedRules(
         eslintRules(file, true),
         eslintRules(file, false)
      )) {
         if (!weakened.has(rule)) weakened.set(rule, file);
      }
   }
   return [...weakened].map(
      ([rule, file]) =>
         `eslint.widget.mjs weakens "${rule}" (e.g. for ${file}); widgets may only add rules or raise them`
   );
}

/**
 * The kit ref to compare with: the argument, WIDGET_KIT_REF, the `upstream`
 * remote widgets add for the kit, or HEAD inside widget-kit itself.
 * @param {string | undefined} argument
 */
export function resolveKitRef(argument, refExists) {
   if (argument) return argument;
   if (process.env.WIDGET_KIT_REF) return process.env.WIDGET_KIT_REF;
   return refExists('upstream/main') ? 'upstream/main' : 'HEAD';
}

function main() {
   const args = process.argv.slice(2);
   const flags = args.filter(arg => arg.startsWith('--'));
   const kitRef = resolveKitRef(
      args.find(arg => !arg.startsWith('--')),
      ref => {
         try {
            git('rev-parse', '--verify', '--quiet', ref);
            return true;
         } catch {
            return false;
         }
      }
   );
   const kitHead = git('rev-parse', '--verify', `${kitRef}^{commit}`);
   // While `git merge upstream/main` is in progress, the kit being merged.
   const merging = (() => {
      try {
         return git('rev-parse', '--verify', '--quiet', 'MERGE_HEAD');
      } catch {
         return 'HEAD';
      }
   })();
   let base;
   try {
      base = git(
         'merge-base',
         flags.includes('--fix') ? merging : 'HEAD',
         kitHead
      );
   } catch {
      console.error(
         `✖ HEAD does not contain widget-kit history (${kitRef}); merge widget-kit main first`
      );
      process.exit(1);
   }

   if (flags.includes('--fix')) {
      const kitFiles = [...tree(base).keys()].filter(isKitOwned);
      git('checkout', base, '--', ...kitFiles);
      git('add', '--', ...kitFiles);
      console.log(
         `✔ restored ${kitFiles.length} kit-owned files from widget-kit ${base.slice(0, 9)}; review and commit`
      );
      return;
   }

   const errors = compareKitFiles(tree(base), tree('HEAD')).map(
      ({ path, problem }) =>
         problem === 'missing'
            ? `${path}: removed, but the kit owns it`
            : `${path}: differs from widget-kit ${base.slice(0, 9)}; see \`git diff ${base.slice(0, 9)} HEAD -- ${path}\``
   );
   errors.push(...checkEslintExtension());

   const behind = git('rev-list', '--count', `HEAD..${kitHead}`);
   const stale = behind !== '0';
   if (stale) {
      const message = `widget-kit main has ${behind} commit(s) this branch has not merged (merged kit: ${base.slice(0, 9)}, kit main: ${kitHead.slice(0, 9)})`;
      if (flags.includes('--require-latest')) errors.push(message);
      else console.warn(`⚠ ${message}`);
   }

   for (const error of errors) console.error(`✖ ${error}`);
   if (errors.length > 0) {
      console.error(
         `\n${errors.length} kit file problem(s). Kit-owned files change only by merging widget-kit main; put widget changes in the widget's own files or the extension points listed in AGENTS.md. \`node scripts/verify-kit-files.mjs --fix\` restores the kit's versions.`
      );
      process.exit(1);
   }
   console.log(`✔ kit-owned files match widget-kit ${base.slice(0, 9)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
