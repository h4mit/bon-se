#!/usr/bin/env node
/**
 * Dependency and repository hygiene the MetaBase host relies on.
 *
 * The shared runtime provides Angular, RxJS and Teyf at the versions the kit
 * pins, so a widget must resolve exactly those versions; the package manager,
 * lockfile and manifest runtime must match the kit too. Everything is read
 * from git (HEAD and <kit-ref>), so no install is needed.
 *
 * Usage: node scripts/check-dependencies.mjs [kit-ref] (see verify-kit-files.mjs)
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Packages the shared runtime provides; their resolved versions must match the kit. */
export const SHARED_RUNTIME_PACKAGES = [
   '@angular/common',
   '@angular/compiler',
   '@angular/compiler-cli',
   '@angular/core',
   '@angular/elements',
   '@angular/forms',
   '@angular/localize',
   '@angular/platform-browser',
   '@angular/router',
   '@teyf/angular',
   '@teyf/design-system',
   'rxjs'
];

const FOREIGN_LOCKFILES = [
   'package-lock.json',
   'npm-shrinkwrap.json',
   'yarn.lock',
   'bun.lockb',
   'bun.lock'
];

/**
 * Resolved versions of the root importer in a pnpm lockfile, keyed by name.
 * @param {string} lockfile pnpm-lock.yaml content (pnpm's own formatting)
 */
export function rootImporterVersions(lockfile) {
   /** @type {Record<string, string>} */
   const versions = {};
   const documents = lockfile.split(/^---$/m);
   for (const document of documents) {
      const root =
         /^importers:\n\n {2}\.:\n([\s\S]*?)(?=^\S|$(?![\s\S]))/m.exec(
            document
         );
      if (!root) continue;
      const entry =
         /^ {6}'?([^'\n:]+)'?:\n {8}specifier: [^\n]+\n {8}version: ([^\s(]+)/gm;
      for (const match of root[1].matchAll(entry)) {
         versions[match[1]] = match[2];
      }
   }
   return versions;
}

/**
 * pnpm writes its lockfile with two-space indentation; a formatter (Prettier
 * with tabWidth 3) breaks pnpm's diffs and the version checks here.
 * @param {string} lockfile
 */
export function isPnpmFormatted(lockfile) {
   return !/^(?: {2})* \S/m.test(lockfile);
}

/**
 * @param {{
 *   files: string[];
 *   packageJson: Record<string, unknown>;
 *   kitPackageJson: Record<string, unknown>;
 *   lockfile: string | undefined;
 *   kitLockfile: string;
 *   manifest: Record<string, unknown>;
 *   kitManifest: Record<string, unknown>;
 *   gitignore: string | undefined;
 *   kitGitignore: string;
 *   ignoredTracked: string[];
 *   crlfFiles: string[];
 * }} input
 * @returns {string[]} problems
 */
export function checkDependencies(input) {
   const problems = [];
   const { packageJson, kitPackageJson } = input;

   if (packageJson.packageManager !== kitPackageJson.packageManager) {
      problems.push(
         `package.json packageManager is ${String(packageJson.packageManager)}; the kit uses ${String(kitPackageJson.packageManager)}`
      );
   }
   for (const file of FOREIGN_LOCKFILES.filter(name =>
      input.files.includes(name)
   )) {
      problems.push(`${file} is tracked; widgets use pnpm-lock.yaml only`);
   }

   if (input.lockfile === undefined) {
      problems.push('pnpm-lock.yaml is missing');
   } else if (!isPnpmFormatted(input.lockfile)) {
      problems.push(
         'pnpm-lock.yaml is not in pnpm format (reformatted by a formatter?); restore it with `pnpm install` and keep it in .prettierignore'
      );
   } else {
      // Nexus hosted URLs can leak into local resolutions; CI reads the group.
      if (
         /\btarball:\s*['"]?https:\/\/repo\.fam724\.ir\/repository\/npm-hosted\//.test(
            input.lockfile
         )
      ) {
         problems.push(
            'pnpm-lock.yaml pins npm-hosted tarballs but installs use npm-group; verify the affected packages against npm-group metadata, preserve integrity and remove stale tarball fields (docs/README.md#registry-and-lockfile)'
         );
      }
      const widget = rootImporterVersions(input.lockfile);
      const kit = rootImporterVersions(input.kitLockfile);
      const kitPackages = new Set([
         ...SHARED_RUNTIME_PACKAGES,
         ...Object.keys(
            /** @type {Record<string, string>} */ (
               kitPackageJson.dependencies ?? {}
            )
         ),
         ...Object.keys(
            /** @type {Record<string, string>} */ (
               kitPackageJson.devDependencies ?? {}
            )
         )
      ]);
      for (const name of [...kitPackages].sort()) {
         if (!(name in kit)) continue;
         if (widget[name] !== kit[name]) {
            problems.push(
               `${name} resolves to ${widget[name] ?? 'nothing'} in pnpm-lock.yaml; the kit (and the shared runtime) use ${kit[name]}`
            );
         }
      }
   }

   // The gates run the kit's package scripts; a widget may add scripts but
   // not change the kit's.
   const scripts = /** @type {Record<string, string>} */ (
      packageJson.scripts ?? {}
   );
   for (const [name, command] of Object.entries(
      /** @type {Record<string, string>} */ (kitPackageJson.scripts ?? {})
   )) {
      // `init` turns the template into a widget once; widgets may drop it.
      if (name === 'init' && !(name in scripts)) continue;
      if (scripts[name] !== command) {
         problems.push(
            `package.json script "${name}" must be the kit's: ${command}`
         );
      }
   }
   // Kit dependencies keep the kit's specifier, so every widget builds with
   // the same toolchain and runtime packages; widgets may add their own.
   for (const section of ['dependencies', 'devDependencies']) {
      const kitSection = /** @type {Record<string, string>} */ (
         kitPackageJson[section] ?? {}
      );
      const widgetSection = /** @type {Record<string, string>} */ (
         packageJson[section] ?? {}
      );
      for (const [name, specifier] of Object.entries(kitSection)) {
         if (widgetSection[name] !== specifier) {
            problems.push(
               `package.json ${section}["${name}"] is ${widgetSection[name] ?? 'missing'}; the kit uses ${specifier}`
            );
         }
      }
   }

   const runtime = JSON.stringify(input.manifest.runtime);
   const kitRuntime = JSON.stringify(input.kitManifest.runtime);
   if (runtime !== kitRuntime) {
      problems.push(
         `widget.manifest.json runtime is ${runtime}; the host runtime is ${kitRuntime}`
      );
   }

   if (input.gitignore === undefined) {
      problems.push('.gitignore is missing');
   } else {
      if (!input.gitignore.endsWith('\n')) {
         problems.push('.gitignore must end with a newline');
      }
      const lines = new Set(
         input.gitignore.split('\n').map(line => line.trim())
      );
      const required = input.kitGitignore
         .split('\n')
         .map(line => line.trim())
         .filter(line => line && !line.startsWith('#'));
      for (const entry of required.filter(line => !lines.has(line))) {
         problems.push(`.gitignore lacks the kit entry "${entry}"`);
      }
   }
   for (const file of input.ignoredTracked) {
      problems.push(
         `${file} is tracked but ignored (generated or local file); remove it with \`git rm --cached\``
      );
   }
   for (const file of input.crlfFiles) {
      problems.push(`${file} has CRLF line endings; the repository uses LF`);
   }
   return problems;
}

function git(...args) {
   return execFileSync('git', args, {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024
   });
}

function show(ref, path) {
   try {
      return git('show', `${ref}:${path}`);
   } catch {
      return undefined;
   }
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
   const kitRef = resolveKitRef(process.argv[2], ref => {
      try {
         git('rev-parse', '--verify', '--quiet', ref);
         return true;
      } catch {
         return false;
      }
   });
   const required = (ref, path) => {
      const text = show(ref, path);
      if (text === undefined) throw new Error(`${ref}:${path} not found`);
      return text;
   };
   const files = git('ls-files').split('\n').filter(Boolean);
   const ignoredTracked = git(
      'ls-files',
      '--cached',
      '--ignored',
      '--exclude-standard'
   )
      .split('\n')
      .filter(Boolean);
   // `git grep -I` skips binary files; CR anywhere in a tracked text file.
   const crlfFiles = (() => {
      try {
         return git('grep', '-I', '-l', '-e', '\r', 'HEAD', '--')
            .split('\n')
            .filter(Boolean)
            .map(line => line.replace(/^HEAD:/, ''));
      } catch {
         // git grep exits 1 when nothing matches.
         return [];
      }
   })();

   const problems = checkDependencies({
      files,
      packageJson: JSON.parse(required('HEAD', 'package.json')),
      kitPackageJson: JSON.parse(required(kitRef, 'package.json')),
      lockfile: show('HEAD', 'pnpm-lock.yaml'),
      kitLockfile: required(kitRef, 'pnpm-lock.yaml'),
      manifest: JSON.parse(required('HEAD', 'widget.manifest.json')),
      kitManifest: JSON.parse(required(kitRef, 'widget.manifest.json')),
      gitignore: show('HEAD', '.gitignore'),
      kitGitignore: required(kitRef, '.gitignore'),
      ignoredTracked,
      crlfFiles
   });
   for (const problem of problems) console.error(`✖ ${problem}`);
   if (problems.length > 0) {
      console.error(`\n${problems.length} dependency/repository problem(s).`);
      process.exit(1);
   }
   console.log('✔ dependencies, lockfile and repository files match the kit');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
