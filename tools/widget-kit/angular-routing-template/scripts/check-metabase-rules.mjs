#!/usr/bin/env node
/**
 * Static checks for the MetaBase host contract (see AGENTS.md).
 *
 * Errors fail the build; warnings are reported. The rules only cover things
 * that are mechanically checkable; AGENTS.md remains the source of truth.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const WIDGET_SRC = 'projects/widget/src';
const GLOBAL_STYLESHEET = 'src/styles.scss';
const BOOTSTRAP_DIR = 'src';
const ROOT_TOKEN = '__WIDGET_ROOT__';
const ROOT_EXPRESSION = '#{$mbw-widget-tag}';
const SKILL_ROOTS = ['.agents/skills', '.claude/skills'];
const FORBIDDEN_DEPENDENCIES = ['@shoelace-style/shoelace', 'lit'];
const CLEARANCE_VAR = '--shell-bottom-clearance';
/** Packages the shared runtime provides; anything else would be bundled and duplicated. */
const SHARED_RUNTIME_IMPORTS = new Set([
   '@angular/common',
   '@angular/common/http',
   '@angular/core',
   '@angular/core/rxjs-interop',
   '@angular/elements',
   '@angular/forms',
   '@angular/forms/signals',
   '@angular/localize/init',
   '@angular/platform-browser',
   '@angular/router',
   'rxjs',
   'rxjs/operators'
]);

/** Teyf is consumed per component through its standalone Angular adapters. */
const TEYF_ADAPTER = /^@teyf\/angular\/[a-z0-9-]+$/;
/** Host-owned in production; only the standalone dev bootstrap loads it. */
const TEYF_DEV_BOOTSTRAP_IMPORTS = new Set([
   '@teyf/design-system/styles/theme.css',
   '@teyf/design-system/styles/font.css'
]);

/** @typedef {{ file: string; line: number; level: 'error' | 'warning'; rule: string; message: string }} Finding */

/**
 * @param {string} file repo-relative path
 * @param {string} text
 * @returns {Finding[]}
 */
export function scanSource(file, text) {
   /** @type {Finding[]} */
   const findings = [];
   const add = (index, level, rule, message) =>
      findings.push({ file, line: lineOf(text, index), level, rule, message });
   // Specs and the vitest TestBed setup never ship in the widget bundle.
   if (/\.spec\.ts$/.test(file) || /^src\/(widget-)?test-setup\.ts$/.test(file))
      return findings;

   const inWidget = file.startsWith(`${WIDGET_SRC}/`);
   const inBootstrap = file.startsWith(`${BOOTSTRAP_DIR}/`);
   const isStyle = /\.(css|scss)$/.test(file);
   const isTs = file.endsWith('.ts');
   const isHtml = file.endsWith('.html');

   if (isStyle) {
      scanCss(text, 0, file === GLOBAL_STYLESHEET, add);
   } else if (isTs && inWidget) {
      for (const block of inlineStyles(text)) {
         scanCss(block.css, block.offset, false, add);
      }
   }

   if ((isTs || isHtml) && inWidget) {
      scanNavigation(text, add);
      scanStorage(text, add);
      scanAbsoluteUrls(text, add);
      scanInlineViewport(text, add);
      scanDynamicCode(text, add);
   }
   if (isTs && inBootstrap) scanDynamicCode(text, add);
   if (isTs && (inWidget || inBootstrap)) {
      scanImports(text, add, inBootstrap);
      scanCustomElementsSchema(text, add);
      scanAngularConventions(text, add);
   }
   if (isHtml && inWidget) scanLegacyTemplate(text, add);
   return findings;
}

/**
 * @param {string} text package.json content
 * @returns {Finding[]}
 */
export function scanPackageJson(text) {
   const dependencies = JSON.parse(text).dependencies ?? {};
   return FORBIDDEN_DEPENDENCIES.filter(name => name in dependencies).map(
      name => ({
         file: 'package.json',
         line: 1,
         level: /** @type {const} */ ('error'),
         rule: 'runtime-duplication',
         message: `${name} must not be a dependency: Teyf/Angular are provided by the shared runtime`
      })
   );
}

/**
 * The .agents and .claude skill folders are copies of each other.
 * @param {Record<string, string>} agents path relative to the skills folder -> content
 * @param {Record<string, string>} claude
 * @returns {Finding[]}
 */
export function scanSkillMirror(agents, claude) {
   const hasAgents = Object.keys(agents).length > 0;
   const hasClaude = Object.keys(claude).length > 0;
   if (!hasAgents && !hasClaude) return [];
   if (hasAgents !== hasClaude) {
      return [
         skillFinding(SKILL_ROOTS.join(' <> '), 'only one skills folder exists')
      ];
   }
   const paths = new Set([...Object.keys(agents), ...Object.keys(claude)]);
   return [...paths]
      .filter(path => agents[path] !== claude[path])
      .sort()
      .map(path =>
         skillFinding(path, 'differs between .agents/skills and .claude/skills')
      );
}

function skillFinding(file, message) {
   return {
      file,
      line: 1,
      level: /** @type {const} */ ('error'),
      rule: 'skill-mirror',
      message: `${message}; keep the two copies identical`
   };
}

function scanCss(css, offset, requireScope, add) {
   const stripped = stripStyleNoise(
      // Same length, so offsets (and line numbers) stay exact.
      css.replace(/#\{\s*\$mbw-widget-tag\s*\}/g, match =>
         ROOT_TOKEN.padEnd(match.length, '_')
      )
   );
   const stack = [];
   let prelude = '';
   let preludeStart = 0;
   for (let index = 0; index < stripped.length; index++) {
      const char = stripped[index];
      if (char === '{') {
         const selector = prelude.trim();
         const at =
            offset +
            preludeStart +
            (prelude.length - prelude.trimStart().length);
         if (selector.startsWith('@')) {
            stack.push(
               /^@(keyframes|font-face|property|mixin|function|each|for|while|if|else)\b/.test(
                  selector
               )
                  ? 'skip'
                  : 'at'
            );
         } else {
            if (!stack.includes('skip') && !stack.includes('rule')) {
               checkSelector(selector, at, requireScope, add);
            }
            stack.push('rule');
         }
         prelude = '';
         preludeStart = index + 1;
      } else if (char === '}') {
         stack.pop();
         prelude = '';
         preludeStart = index + 1;
      } else if (char === ';') {
         prelude = '';
         preludeStart = index + 1;
      } else {
         prelude += char;
      }
   }
   scanViewportDeclarations(stripped, offset, add);
   const fixed = /position\s*:\s*fixed/g;
   for (let match = fixed.exec(stripped); match; match = fixed.exec(stripped)) {
      const declarations = stripped.slice(
         stripped.lastIndexOf('{', match.index) + 1,
         stripped.indexOf('}', match.index)
      );
      if (isShellAwareFixed(declarations)) continue;
      add(
         offset + match.index,
         'warning',
         'position-fixed',
         `fixed elements can sit under the bottom navigation; offset them with var(${CLEARANCE_VAR}, 0px)`
      );
   }
}

/**
 * A fixed element is safe when it keeps clear of the bottom navigation:
 * either it is offset from the bottom with the shell clearance, or it is
 * anchored below the top safe area and its height is bounded (a small
 * control, or a header limited to the space the shell leaves).
 * @param {string} declarations the rule body holding `position: fixed`
 */
function isShellAwareFixed(declarations) {
   const value = name =>
      new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]*)`).exec(
         declarations
      )?.[1] ?? '';
   const bottom = `${value('bottom')} ${value('inset-block-end')}`;
   if (bottom.includes(CLEARANCE_VAR)) return true;

   const top = `${value('top')} ${value('inset-block-start')}`;
   if (!/env\(\s*safe-area-inset-top\b/.test(top)) return false;
   const sizes = ['height', 'max-height', 'block-size', 'max-block-size'].map(
      value
   );
   return sizes.some(
      size =>
         /^\s*[\d.]+(?:px|rem|em)\s*$/.test(size) ||
         /^\s*calc\(\s*var\(--mbw-available-height\)/.test(size)
   );
}

function checkSelector(selector, index, requireScope, add) {
   for (const part of splitSelectors(selector)) {
      const value = part.trim();
      if (/^(html|body|:root)(?![\w-])/.test(value)) {
         add(
            index,
            'error',
            'global-selector',
            `"${value}" styles the whole portal page; scope the rule to the widget (":host" or "${ROOT_EXPRESSION}")`
         );
      } else if (requireScope && !value.startsWith(ROOT_TOKEN)) {
         add(
            index,
            'error',
            'unscoped-global-css',
            `"${value}" in the global stylesheet must start with "${ROOT_EXPRESSION}" (the widget element) so it cannot affect the portal`
         );
      }
   }
}

function scanViewportDeclarations(css, offset, add) {
   const pattern = /(?:min-|max-)?height\s*:\s*([^;}]*)/g;
   for (let match = pattern.exec(css); match; match = pattern.exec(css)) {
      reportViewportValue(match[1], offset + match.index, add);
   }
}

function scanInlineViewport(text, add) {
   const pattern = /style\s*=\s*"[^"]*height\s*:\s*([^;"]*)/g;
   for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      reportViewportValue(match[1], match.index, add);
   }
}

function reportViewportValue(value, index, add) {
   if (value.includes(CLEARANCE_VAR)) return;
   const units = /(\d+(?:\.\d+)?)(dvh|svh|lvh|vh)\b/.exec(value);
   if (!units) return;
   if (Number(units[1]) === 100) {
      add(
         index,
         'error',
         'viewport-height',
         `"${value.trim()}" ignores the space the shell reserves for the mobile navigation; use calc(100dvh - var(${CLEARANCE_VAR}, 0px))`
      );
   } else {
      add(
         index,
         'warning',
         'viewport-height',
         `"${value.trim()}" is relative to the raw viewport; size to the space the shell leaves (var(${CLEARANCE_VAR}))`
      );
   }
}

function scanNavigation(text, add) {
   const pattern =
      /(?:\bwindow\.|(?<![\w.$]))location\.(?:href|assign|replace)\b|\bwindow\.location\s*=(?!=)|(?:\bwindow\.|(?<![\w.$]))history\.(?:pushState|replaceState|back|forward|go)\b/g;
   for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      add(
         match.index,
         'error',
         'browser-navigation',
         'the portal owns the browser URL; navigate with the widget router or a host "navigate" event'
      );
   }
}

function scanStorage(text, add) {
   const pattern =
      /\b(?:localStorage|sessionStorage|indexedDB)\b|document\.cookie/g;
   for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      const lineText = text.slice(
         text.lastIndexOf('\n', match.index) + 1,
         text.indexOf('\n', match.index) === -1
            ? undefined
            : text.indexOf('\n', match.index)
      );
      const sensitive = /token|jwt|otp|challenge|password|secret/i.test(
         lineText
      );
      add(
         match.index,
         sensitive ? 'error' : 'warning',
         'browser-storage',
         sensitive
            ? 'tokens, OTP, challenges and passwords must never be stored in the browser'
            : 'browser storage is per browser profile and not shared with the portal; avoid it for anything but UI convenience'
      );
   }
}

function scanAbsoluteUrls(text, add) {
   const pattern = /['"`](https?:\/\/(?!www\.w3\.org\/)[^'"`\s]+)['"`]/g;
   for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      add(
         match.index,
         'error',
         'absolute-url',
         `"${match[1]}": widgets call Bon3 through relative /api URLs only`
      );
   }
}

function scanImports(text, add, inBootstrap = false) {
   const pattern =
      /(?:\bfrom|\bimport)\s*\(?\s*['"]((?:@angular|@teyf|rxjs|lit|@shoelace-style)[^'"]*)['"]/g;
   for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      const source = match[1];
      if (SHARED_RUNTIME_IMPORTS.has(source)) continue;
      if (TEYF_ADAPTER.test(source)) continue;
      if (inBootstrap && TEYF_DEV_BOOTSTRAP_IMPORTS.has(source)) continue;
      if (source.startsWith('@teyf/')) {
         add(
            match.index,
            'error',
            'teyf-granular-import',
            `"${source}": import Teyf components through their Angular adapter, e.g. \`import { TeyfButton } from '@teyf/angular/button'\` in the component's \`imports\`; the host owns Teyf styles and theme`
         );
         continue;
      }
      add(
         match.index,
         'error',
         'unshared-package',
         `"${source}" is not provided by the shared runtime and would be bundled or duplicated; use only: ${[...SHARED_RUNTIME_IMPORTS].join(', ')}`
      );
   }
}

function scanCustomElementsSchema(text, add) {
   const pattern = /\bCUSTOM_ELEMENTS_SCHEMA\b/g;
   for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      add(
         match.index,
         'warning',
         'custom-elements-schema',
         'type-check Teyf tags with their `@teyf/angular/<name>` adapters instead of CUSTOM_ELEMENTS_SCHEMA'
      );
   }
}

function scanAngularConventions(text, add) {
   const rules = [
      [
         /@NgModule\s*\(/g,
         'error',
         'angular-ngmodule',
         'use standalone components; NgModules are not allowed'
      ],
      [
         /['"]zone\.js(?:\/[^'"]*)?['"]/g,
         'error',
         'angular-zone',
         'the widget is zoneless; do not import zone.js'
      ],
      [
         /@(?:Input|Output)\s*\(/g,
         'warning',
         'angular-decorator-io',
         'prefer the input()/output()/model() functions'
      ],
      [
         /\*ng(?:If|For|Switch)\b/g,
         'warning',
         'angular-legacy-control-flow',
         'use the built-in @if/@for/@switch control flow'
      ]
   ];
   for (const [pattern, level, rule, message] of rules) {
      for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
         add(match.index, level, rule, message);
      }
   }
}

function scanLegacyTemplate(text, add) {
   for (const match of text.matchAll(/\*ng(?:If|For|Switch)\b/g)) {
      add(
         match.index,
         'warning',
         'angular-legacy-control-flow',
         'use the built-in @if/@for/@switch control flow'
      );
   }
}

function scanDynamicCode(text, add) {
   const pattern = /\beval\s*\(|new\s+Function\s*\(|document\.write\s*\(/g;
   for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      add(
         match.index,
         'error',
         'dynamic-code',
         'dynamic code execution is not allowed'
      );
   }
}

function inlineStyles(text) {
   const blocks = [];
   const pattern = /styles\s*:\s*(?:\[\s*)?`([\s\S]*?)`/g;
   for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      blocks.push({
         css: match[1],
         offset: match.index + match[0].indexOf('`') + 1
      });
   }
   return blocks;
}

function splitSelectors(selector) {
   const parts = [];
   let depth = 0;
   let current = '';
   for (const char of selector) {
      if (char === '(' || char === '[') depth++;
      if (char === ')' || char === ']') depth--;
      if (char === ',' && depth === 0) {
         parts.push(current);
         current = '';
      } else {
         current += char;
      }
   }
   parts.push(current);
   return parts;
}

/** Blanks comments and SCSS interpolation while keeping every character offset. */
function stripStyleNoise(css) {
   const blank = match => match.replace(/[^\n]/g, ' ');
   return css
      .replace(/\/\*[\s\S]*?\*\//g, blank)
      .replace(
         /(^|[^:])\/\/[^\n]*/g,
         (match, lead) => lead + blank(match.slice(lead.length))
      )
      .replace(/#\{[^}]*\}/g, blank);
}

function lineOf(text, index) {
   let line = 1;
   for (
      let position = 0;
      position < index && position < text.length;
      position++
   ) {
      if (text[position] === '\n') line++;
   }
   return line;
}

function walk(directory) {
   if (!existsSync(directory)) return [];
   return readdirSync(directory).flatMap(name => {
      const path = join(directory, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
   });
}

function readTree(root, base) {
   return Object.fromEntries(
      walk(join(root, base)).map(path => [
         relative(join(root, base), path).replaceAll('\\', '/'),
         readFileSync(path, 'utf8')
      ])
   );
}

/** Runs every check against the repository at `root`. */
/**
 * The production bundle hands its component to the host runtime, which
 * defines the element once (retries and the other locale's bundle reuse it)
 * and reports bootstrap failures through the exported `ready` promise.
 * @param {string} text src/main.ts content
 * @returns {Finding[]}
 */
export function scanBootstrap(text) {
   const findings = [];
   const add = message =>
      findings.push({
         file: 'src/main.ts',
         line: 1,
         level: /** @type {const} */ ('error'),
         rule: 'runtime-bootstrap',
         message
      });
   if (!/MetaBaseWidgetRuntime\.registerWidget\s*\(/.test(text)) {
      add(
         'register the widget with window.MetaBaseWidgetRuntime.registerWidget(...) in production (see the kit main.ts)'
      );
   }
   if (!/export\s+const\s+ready\b/.test(text)) {
      add('export the bootstrap promise as `ready` for the host');
   }
   return findings;
}

export function checkRepository(root = '.') {
   const files = [
      ...walk(join(root, WIDGET_SRC)),
      ...readdirSync(join(root, BOOTSTRAP_DIR))
         .map(name => join(root, BOOTSTRAP_DIR, name))
         .filter(path => statSync(path).isFile())
   ];
   const findings = files.flatMap(path =>
      scanSource(
         relative(root, path).replaceAll('\\', '/'),
         readFileSync(path, 'utf8')
      )
   );
   findings.push(
      ...scanPackageJson(readFileSync(join(root, 'package.json'), 'utf8'))
   );
   const main = join(root, BOOTSTRAP_DIR, 'main.ts');
   if (existsSync(main))
      findings.push(...scanBootstrap(readFileSync(main, 'utf8')));
   findings.push(
      ...scanSkillMirror(
         readTree(root, SKILL_ROOTS[0]),
         readTree(root, SKILL_ROOTS[1])
      )
   );
   return findings;
}

function main() {
   const findings = checkRepository('.');
   for (const finding of findings) {
      const mark = finding.level === 'error' ? '✖' : '⚠';
      console.log(
         `${mark} ${finding.file}:${finding.line} [${finding.rule}] ${finding.message}`
      );
   }
   const errors = findings.filter(finding => finding.level === 'error');
   if (errors.length) {
      console.error(
         `\n${errors.length} Bon3 rule violation(s). See AGENTS.md.`
      );
      process.exit(1);
   }
   console.log(
      findings.length
         ? `✔ Bon3 rules passed with ${findings.length} warning(s)`
         : '✔ Bon3 rules passed'
   );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
