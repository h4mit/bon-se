#!/usr/bin/env node

import {
   cpSync,
   existsSync,
   mkdirSync,
   readFileSync,
   rmSync,
   writeFileSync
} from 'node:fs';

import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { emitKeypressEvents } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { selectStarter } from './angular-routing-template/scripts/select-starter.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const kitRoot = __dirname;
const workspaceRoot = resolve(kitRoot, '../..');
let pipedInput = '';
if (!process.stdin.isTTY) {
   try {
      pipedInput = readFileSync(0, 'utf-8');
   } catch (error) {
      if (error.code !== 'EAGAIN') throw error;
   }
}
const pipedAnswers = pipedInput.trim() ? pipedInput.split(/\r?\n/) : null;

await main();

async function main() {
   const args = parseArgs(process.argv.slice(2));
   const answers = await askMissingOptions(args);
   const name = answers.name;
   const displayName = answers['display-name'];
   const description = answers.description;
   const version = answers.version;
   const kind = answers.kind;
   const template = answers.template;
   const outDir = resolve(process.cwd(), answers.out);
   const packageScope = answers.scope;
   const force = answers.force === 'true' || answers.force === true;
   const gitSsh = answers['git-ssh'];
   const push = answers.push === 'true' || answers.push === true;

   if (template !== 'angular-routing') {
      fail(
         `Unsupported template "${template}". Available templates: angular-routing.`
      );
   }

   const normalized = normalizeName(name);
   const className = pascalCase(normalized);
   const widgetId = `${normalized.kebab}-${version}`;
   const elementTag = answers['element-tag'] ?? `b3w-${normalized.kebab}`;
   const globalName = answers['global-name'] ?? `Bon3${className}Widget`;
   const packageName =
      answers['package-name'] ?? `@${packageScope}/${normalized.kebab}-widget`;

   if (existsSync(outDir)) {
      if (!force) {
         const overwrite = await confirm(
            `Output path already exists: ${outDir}\nOverwrite it?`,
            false
         );
         if (!overwrite) fail('Widget scaffold cancelled.');
      }
      rmSync(outDir, { recursive: true, force: true });
   }

   createOutputDirectory(outDir);
   copyTemplate(outDir);
   selectStarter(outDir, kind);
   mkdirSync(join(outDir, 'docs'), { recursive: true });
   cpSync(
      join(workspaceRoot, 'docs/widget/angular-routing-template.md'),
      join(outDir, 'docs/README.md')
   );
   rewriteJson(join(outDir, 'package.json'), value => ({
      ...value,
      name: packageName,
      version,
      description
   }));

   rewriteJson(join(outDir, 'widget.manifest.json'), value => ({
      ...value,
      widgetId,
      version,
      kind,
      elementTag,
      globalName,
      displayName
   }));

   replaceIfExists(join(outDir, 'src/app/app.messages.ts'), [
      ['عنوان ویجت', displayName],
      ['محتوای ویجت خود را اینجا بنویسید', description]
   ]);
   replaceIfExists(
      join(outDir, 'projects/widget/src/lib/pages/home/home.component.ts'),
      [
         ['عنوان ویجت Angular', displayName],
         ['محتوای ویجت Angular خود را اینجا بنویسید', description]
      ]
   );
   replaceIfExists(join(outDir, 'src/locale/messages.en.xlf'), [
      ['عنوان ویجت Angular', displayName],
      ['محتوای ویجت Angular خود را اینجا بنویسید', description]
   ]);
   replaceIfExists(join(outDir, 'index.html'), [
      ['b3w-angular-widget', elementTag],
      ['b3w-angular-routing-widget', elementTag]
   ]);
   replaceIfExists(join(outDir, 'README.md'), [
      ['# Angular routing widget', `# ${displayName}`]
   ]);
   replaceIfExists(join(outDir, 'docs/README.md'), [
      ['# Angular Routing Widget Template', `# ${displayName}`],
      ['Angular 22 workspace for a routable Bon3 remote widget.', description]
   ]);

   if (gitSsh) {
      setupGitRepository(outDir, gitSsh, push);
   }

   console.log(`✓ Widget scaffold created at ${relativeToWorkspace(outDir)}`);
   console.log(`  package: ${packageName}`);
   console.log(`  widgetId: ${widgetId}`);
   console.log(`  element: ${elementTag}`);
   console.log('\nNext:');
   console.log(`  cd ${outDir}`);
   console.log('  pnpm install');
   console.log('  pnpm run build');
   console.log(
      '\nRead AGENTS.md first: it lists what Bon3 requires and forbids.'
   );
   if (gitSsh && !push) {
      console.log('  git add .');
      console.log('  git commit -m "Initial widget scaffold"');
      console.log('  git push -u origin main');
   }
}

async function askMissingOptions(parsed) {
   const prompt = createPrompt();

   try {
      const name = await promptRequired(prompt, parsed.name, 'Widget name');
      const displayName = await promptWithDefault(
         prompt,
         parsed['display-name'],
         'Display name',
         titleCase(name)
      );
      const description = await promptWithDefault(
         prompt,
         parsed.description,
         'Description',
         `A Bon3 widget for ${displayName}.`
      );
      const version = await promptWithDefault(
         prompt,
         parsed.version,
         'Version',
         '0.1.0'
      );
      const kind = await promptWithDefault(
         prompt,
         parsed.kind,
         'Widget kind (content or authentication)',
         'content'
      );
      if (!['content', 'authentication'].includes(kind)) {
         fail('Widget kind must be either "content" or "authentication".');
      }
      const out = await promptWithDefault(
         prompt,
         parsed.out,
         'Output path, relative path recommended',
         name
      );
      const template =
         parsed.template ??
         (await prompt.select(
            'Template type',
            [
               {
                  name: 'Angular Routing (angular-routing)',
                  value: 'angular-routing'
               }
            ],
            'angular-routing'
         ));
      const scope = await promptWithDefault(
         prompt,
         parsed.scope,
         'NPM package scope',
         'bon3'
      );
      const gitSsh = await promptWithDefault(
         prompt,
         parsed['git-ssh'],
         'Git repository SSH',
         ''
      );
      const push =
         parsed.push ??
         (gitSsh
            ? await confirmWithPrompt(
                 prompt,
                 'Commit and push scaffold now?',
                 false
              )
            : false);

      return {
         ...parsed,
         name,
         'display-name': displayName,
         description,
         version,
         kind,
         out,
         template,
         scope,
         'git-ssh': gitSsh,
         push
      };
   } finally {
      prompt.close();
   }
}

function createPrompt() {
   if (pipedAnswers) {
      return {
         canAsk: true,
         async question(label) {
            process.stdout.write(label);
            return pipedAnswers.shift() ?? '';
         },
         async select(message, choices, fallback) {
            process.stdout.write(`${message}\n`);
            const answer = pipedAnswers.shift();
            const choice = choices.find(
               c => c.value === answer || c.name === answer
            );
            return choice ? choice.value : fallback;
         },
         close() {}
      };
   }

   const rl = createInterface({
      input: process.stdin,
      output: process.stdout
   });

   return {
      canAsk: process.stdin.isTTY,
      question: value => rl.question(value),
      select: async (message, choices, fallback) => {
         if (!process.stdin.isTTY) return fallback;

         rl.pause();
         process.stdin.resume();

         let selectedIndex = choices.findIndex(c => c.value === fallback);
         if (selectedIndex === -1) selectedIndex = 0;

         emitKeypressEvents(process.stdin);
         const wasRaw = process.stdin.isRaw;
         if (process.stdin.setRawMode) process.stdin.setRawMode(true);

         const render = () => {
            let out = `\x1B[?25l${message}:\n`; // Hide cursor
            choices.forEach((choice, i) => {
               const isSelected = i === selectedIndex;
               const prefix = isSelected ? '❯' : ' ';
               const color = isSelected ? '\x1b[36m' : '';
               const reset = isSelected ? '\x1b[0m' : '';
               out += `  ${prefix} ${color}${choice.name}${reset}\n`;
            });
            process.stdout.write(out);
         };

         const clear = () => {
            process.stdout.write(`\x1B[${choices.length + 1}A\x1B[J`);
         };

         return new Promise(resolve => {
            render();

            const onKeypress = (str, key) => {
               if (key.name === 'up') {
                  clear();
                  selectedIndex =
                     (selectedIndex - 1 + choices.length) % choices.length;
                  render();
               } else if (key.name === 'down') {
                  clear();
                  selectedIndex = (selectedIndex + 1) % choices.length;
                  render();
               } else if (key.name === 'return' || key.name === 'enter') {
                  cleanup();
                  resolve(choices[selectedIndex].value);
               } else if (key.ctrl && key.name === 'c') {
                  cleanup();
                  process.exit(1);
               }
            };

            const cleanup = () => {
               process.stdin.removeListener('keypress', onKeypress);
               if (process.stdin.setRawMode) process.stdin.setRawMode(wasRaw);
               process.stdout.write('\x1B[?25h'); // Show cursor
               clear();
               process.stdout.write(
                  `${message}: \x1b[36m${choices[selectedIndex].name}\x1b[0m\n`
               );
               rl.resume();
            };

            process.stdin.on('keypress', onKeypress);
         });
      },
      close: () => rl.close()
   };
}

async function promptRequired(prompt, current, label) {
   if (typeof current === 'string' && current.trim()) return current.trim();
   if (!prompt.canAsk) fail(`Missing required option: --${dashCase(label)}`);
   while (true) {
      const value = (await prompt.question(`${label}: `)).trim();
      if (value) return value;
      console.log(`${label} is required.`);
   }
}

async function promptWithDefault(prompt, current, label, fallback) {
   if (typeof current === 'string' && current.trim()) return current.trim();
   if (!prompt.canAsk) return fallback;
   const value = (await prompt.question(`${label} (${fallback}): `)).trim();
   return value || fallback;
}

async function confirm(message, fallback) {
   const prompt = createPrompt();

   try {
      return await confirmWithPrompt(prompt, message, fallback);
   } finally {
      prompt.close();
   }
}

async function confirmWithPrompt(prompt, message, fallback) {
   if (!prompt.canAsk) return fallback;
   const suffix = fallback ? 'Y/n' : 'y/N';
   const value = (await prompt.question(`${message} [${suffix}] `))
      .trim()
      .toLowerCase();
   if (!value) return fallback;
   return value === 'y' || value === 'yes';
}

function parseArgs(argv) {
   const parsed = {};
   for (let i = 0; i < argv.length; i += 1) {
      const arg = argv[i];
      if (!arg.startsWith('--')) continue;
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
         parsed[key] = true;
      } else {
         parsed[key] = next;
         i += 1;
      }
   }
   return parsed;
}

function fail(message) {
   console.error(message);
   process.exit(1);
}

function createOutputDirectory(outDir) {
   try {
      mkdirSync(outDir, { recursive: true });
   } catch (error) {
      if (error?.code === 'EACCES' || error?.code === 'ENOENT') {
         fail(
            `Cannot create output path: ${outDir}\n` +
               'Use a writable relative path like "amin-test" or "../amin-test-widget". ' +
               'A path starting with "/" points to the filesystem root.'
         );
      }
      throw error;
   }
}

function copyTemplate(outDir) {
   const templateDir = join(kitRoot, 'angular-routing-template');
   try {
      cpSync(templateDir, outDir, {
         recursive: true,
         filter: source => {
            const relative = source.slice(templateDir.length + 1);
            const topLevel = relative.split(/[\\/]/)[0];
            // Generated output and local-only files of the template checkout
            // must never leak into a new widget repository.
            const privateEnv =
               /^\.env(?:\.|$)/.test(topLevel) &&
               !topLevel.endsWith('.example');
            return (
               !privateEnv &&
               ![
                  '.git',
                  'node_modules',
                  'dist',
                  'dist-cli',
                  'dist-lib',
                  '.angular',
                  'proxy.local.conf.json',
                  '.docker',
                  'release',
                  'certificates',
                  'package-lock.json',
                  'coverage',
                  'test-results',
                  'playwright-report',
                  '.lighthouseci'
               ].includes(topLevel)
            );
         }
      });
   } catch (error) {
      if (error?.code === 'EACCES') {
         fail(`Cannot write widget template files into: ${outDir}`);
      }
      throw error;
   }
}

function setupGitRepository(outDir, gitSsh, push) {
   const init = spawnSync('git', ['init', '-b', 'main'], {
      cwd: outDir,
      stdio: 'inherit'
   });
   if (init.status !== 0) {
      runGit(outDir, ['init']);
      runGit(outDir, ['branch', '-M', 'main']);
   }

   const remotes = spawnSync('git', ['remote'], {
      cwd: outDir,
      encoding: 'utf-8'
   });
   if (remotes.status !== 0) fail('Failed to read git remotes.');
   if (remotes.stdout.split(/\r?\n/).includes('origin')) {
      runGit(outDir, ['remote', 'set-url', 'origin', gitSsh]);
   } else {
      runGit(outDir, ['remote', 'add', 'origin', gitSsh]);
   }

   if (!push) return;

   runGit(outDir, ['add', '.']);
   runGit(outDir, ['commit', '-m', 'Initial widget scaffold']);
   runGit(outDir, ['push', '-u', 'origin', 'main']);
}

function runGit(cwd, args) {
   const result = spawnSync('git', args, {
      cwd,
      stdio: 'inherit'
   });
   if (result.status !== 0) {
      fail(`git ${args.join(' ')} failed.`);
   }
}

function normalizeName(value) {
   const words = value
      .trim()
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .split(/[^a-zA-Z0-9]+/)
      .filter(Boolean)
      .map(item => item.toLowerCase());
   if (!words.length) fail(`Invalid widget name: ${value}`);
   return {
      kebab: words.join('-'),
      snake: words.join('_'),
      words
   };
}

function pascalCase(value) {
   return value.words.map(capitalise).join('');
}

function titleCase(value) {
   return normalizeName(value).words.map(capitalise).join(' ');
}

function dashCase(value) {
   return value.toLowerCase().replaceAll(' ', '-');
}

function capitalise(value) {
   return value.charAt(0).toUpperCase() + value.slice(1);
}

function rewriteJson(file, next) {
   const current = JSON.parse(readFileSync(file, 'utf-8'));
   writeFileSync(file, `${JSON.stringify(next(current), null, 3)}\n`, 'utf-8');
}

function replaceInFile(file, replacements) {
   let content = readFileSync(file, 'utf-8');
   for (const [from, to] of replacements) {
      content = content.replaceAll(from, to);
   }
   writeFileSync(file, content, 'utf-8');
}

function replaceIfExists(file, replacements) {
   if (!existsSync(file)) return;
   replaceInFile(file, replacements);
}

function relativeToWorkspace(path) {
   return path.startsWith(workspaceRoot)
      ? path.replace(`${workspaceRoot}/`, '')
      : path;
}
