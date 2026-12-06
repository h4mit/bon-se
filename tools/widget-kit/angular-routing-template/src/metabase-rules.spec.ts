import { describe, expect, it } from 'vitest';
import {
   checkRepository,
   scanBootstrap,
   scanPackageJson,
   scanSkillMirror,
   scanSource
} from '../scripts/check-metabase-rules.mjs';

const widget = (name: string) => `projects/widget/src/lib/${name}`;
const rules = (file: string, text: string) =>
   scanSource(file, text).map(f => `${f.level}:${f.rule}`);

describe('MetaBase rules checker', () => {
   describe('global CSS', () => {
      it('rejects rules that style the whole portal page', () => {
         expect(rules('src/styles.scss', 'html { color: red }')).toContain(
            'error:global-selector'
         );
         expect(
            rules(widget('a.ts'), 'styles: [`body, .x { margin: 0 }`]')
         ).toContain('error:global-selector');
         expect(rules('src/styles.scss', ':root { --a: 1 }')).toContain(
            'error:global-selector'
         );
      });

      it('requires the global stylesheet to be scoped to the widget root', () => {
         expect(rules('src/styles.scss', '.card { padding: 0 }')).toContain(
            'error:unscoped-global-css'
         );
         expect(
            rules('src/styles.scss', '* { box-sizing: border-box }')
         ).toContain('error:unscoped-global-css');
         expect(
            rules(
               'src/styles.scss',
               '#{$mbw-widget-tag}, #{$mbw-widget-tag} * { box-sizing: border-box }'
            )
         ).toEqual([]);
      });

      it('allows at-rules and scoped rules inside media queries', () => {
         const css = `
            @keyframes spin { from { opacity: 0 } to { opacity: 1 } }
            @media (max-width: 600px) { #{$mbw-widget-tag} .a { margin: 0 } }
         `;
         expect(rules('src/styles.scss', css)).toEqual([]);
      });

      it('lets component styles use :host and normal selectors', () => {
         expect(
            rules(
               widget('a.ts'),
               'styles: [`:host { display: grid } .a { margin: 0 }`]'
            )
         ).toEqual([]);
      });
   });

   describe('viewport height', () => {
      it('rejects a raw 100dvh/100vh height', () => {
         expect(
            rules(
               'src/styles.scss',
               '#{$mbw-widget-tag} { min-height: 100dvh }'
            )
         ).toContain('error:viewport-height');
         expect(
            rules(widget('a.ts'), 'styles: [`:host { height: 100vh }`]')
         ).toContain('error:viewport-height');
      });

      it('accepts a height that subtracts the shell clearance', () => {
         expect(
            rules(
               'src/styles.scss',
               '#{$mbw-widget-tag} { min-height: calc(100dvh - var(--shell-bottom-clearance, 0px)) }'
            )
         ).toEqual([]);
      });

      it('warns about other viewport-relative heights', () => {
         expect(
            rules('src/styles.scss', '#{$mbw-widget-tag} { min-height: 95dvh }')
         ).toEqual(['warning:viewport-height']);
      });

      it('checks inline template styles too', () => {
         expect(
            rules(widget('a.html'), '<div style="min-height: 100dvh"></div>')
         ).toContain('error:viewport-height');
      });
   });

   describe('fixed overlays', () => {
      it('warns when a fixed header has no shell-aware height limit', () => {
         expect(
            rules(widget('a.css'), '.header { position: fixed; top: 0; }')
         ).toContain('warning:position-fixed');
      });

      it('accepts a safe-area header limited to the shell available height', () => {
         expect(
            rules(
               widget('a.css'),
               `.header {
            position: fixed;
            inset-block-start: env(safe-area-inset-top, 0px);
            max-height: calc(var(--mbw-available-height) - env(safe-area-inset-top, 0px));
         }`
            )
         ).toEqual([]);
      });
      it('accepts a small control anchored below the top safe area', () => {
         expect(
            rules(
               widget('a.scss'),
               `.back {
            position: fixed;
            inset-block-start: max(1rem, env(safe-area-inset-top));
            max-block-size: 3rem;
         }`
            )
         ).toEqual([]);
      });

      it('warns when a top-anchored fixed element has no height limit', () => {
         expect(
            rules(
               widget('a.css'),
               '.back { position: fixed; top: max(1rem, env(safe-area-inset-top)); }'
            )
         ).toContain('warning:position-fixed');
      });

      it('accepts a fixed bar offset with the shell bottom clearance', () => {
         expect(
            rules(
               widget('a.css'),
               '.bar { position: fixed; bottom: calc(var(--shell-bottom-clearance, 0px) + 1rem); }'
            )
         ).toEqual([]);
      });
   });

   describe('browser APIs', () => {
      it('rejects direct browser navigation but not Angular Location', () => {
         expect(rules(widget('a.ts'), "window.location.href = '/x'")).toContain(
            'error:browser-navigation'
         );
         expect(
            rules(widget('a.ts'), "history.pushState(null, '', '/x')")
         ).toContain('error:browser-navigation');
         expect(
            rules(
               widget('a.ts'),
               'this.location.back(); private location = inject(Location);'
            )
         ).toEqual([]);
      });

      it('rejects absolute API URLs but not the SVG namespace', () => {
         expect(
            rules(widget('a.ts'), "http.get('https://api.example.com/x')")
         ).toContain('error:absolute-url');
         expect(
            rules(widget('a.ts'), "const ns = 'http://www.w3.org/2000/svg'")
         ).toEqual([]);
      });

      it('rejects storing secrets and only warns about other storage', () => {
         expect(
            rules(widget('a.ts'), "localStorage.setItem('token', t)")
         ).toContain('error:browser-storage');
         expect(
            rules(widget('a.ts'), "localStorage.setItem('tab', 'a')")
         ).toEqual(['warning:browser-storage']);
      });

      it('rejects dynamic code', () => {
         expect(rules(widget('a.ts'), 'eval(code)')).toContain(
            'error:dynamic-code'
         );
      });
   });

   describe('Angular and shared runtime', () => {
      it('rejects packages the shared runtime does not provide', () => {
         expect(
            rules(widget('a.ts'), "import { x } from '@angular/animations';")
         ).toContain('error:unshared-package');
         expect(
            rules(widget('a.ts'), "import { LitElement } from 'lit';")
         ).toContain('error:unshared-package');
      });

      it('accepts the shared runtime packages', () => {
         const source = [
            "import { Component } from '@angular/core';",
            "import { HttpClient } from '@angular/common/http';",
            "import { form } from '@angular/forms/signals';",
            "import { ReactiveFormsModule } from '@angular/forms';",
            "import { TeyfButton } from '@teyf/angular/button';",
            "import { map } from 'rxjs/operators';",
            "import { helper } from './helper';",
            "import type { WidgetContext } from '@widget-template/library';"
         ].join('\n');
         expect(rules(widget('a.ts'), source)).toEqual([]);
      });

      it('requires granular Teyf adapters instead of the catalog or raw subpaths', () => {
         for (const source of [
            "import { provideTayf } from '@teyf/design-system';",
            "import '@teyf/design-system/assets/jalali-date.js';",
            "import '@teyf/design-system/base/button';",
            "import { TeyfButton } from '@teyf/angular';",
            "import { provideTayf } from '@teyf/design-system/core';"
         ]) {
            expect(rules(widget('a.ts'), source)).toContain(
               'error:teyf-granular-import'
            );
         }
         expect(
            rules(
               widget('a.ts'),
               "import { TeyfAlert } from '@teyf/angular/alert';"
            )
         ).toEqual([]);
      });

      it('lets only the dev bootstrap load the Teyf page theme', () => {
         const source = "void import('@teyf/design-system/styles/theme.css');";
         expect(rules('src/main.ts', source)).toEqual([]);
         expect(rules(widget('a.ts'), source)).toContain(
            'error:teyf-granular-import'
         );
      });

      it('warns when CUSTOM_ELEMENTS_SCHEMA bypasses adapter type checking', () => {
         expect(
            rules(widget('a.ts'), 'schemas: [CUSTOM_ELEMENTS_SCHEMA]')
         ).toContain('warning:custom-elements-schema');
      });

      it('rejects NgModule and zone.js and warns about legacy syntax', () => {
         expect(rules(widget('a.ts'), `@NgModule({})`)).toContain(
            'error:angular-ngmodule'
         );
         expect(rules(widget('a.ts'), "import 'zone.js';")).toContain(
            'error:angular-zone'
         );
         expect(rules(widget('a.ts'), `@Input() name = "";`)).toContain(
            'warning:angular-decorator-io'
         );
         expect(rules(widget('a.html'), '<p *ngIf="x">a</p>')).toContain(
            'warning:angular-legacy-control-flow'
         );
         expect(rules(widget('a.html'), '@if (x) { <p>a</p> }')).toEqual([]);
      });
   });

   it('ignores spec files', () => {
      expect(
         rules(widget('a.spec.ts'), "window.location.href = 'http://x.test'")
      ).toEqual([]);
   });

   it('ignores the vitest setup files', () => {
      for (const file of ['src/test-setup.ts', 'src/widget-test-setup.ts']) {
         expect(rules(file, "import '@angular/core/testing';")).toEqual([]);
      }
   });

   it('requires the host runtime bootstrap in src/main.ts', () => {
      expect(
         scanBootstrap(
            'customElements.define(tag, element); export const ready = start();'
         ).map(finding => finding.rule)
      ).toEqual(['runtime-bootstrap']);
      expect(
         scanBootstrap(
            'export const ready = window.MetaBaseWidgetRuntime.registerWidget(id, tag, C, config);'
         )
      ).toEqual([]);
   });

   it('rejects dependencies the shared runtime already provides', () => {
      const findings = scanPackageJson(
         JSON.stringify({
            dependencies: { '@shoelace-style/shoelace': '1', rxjs: '7' }
         })
      );
      expect(findings.map(f => f.rule)).toEqual(['runtime-duplication']);
   });

   it('requires the two skill folders to stay identical', () => {
      expect(
         scanSkillMirror({ 'a/SKILL.md': 'x' }, { 'a/SKILL.md': 'x' })
      ).toEqual([]);
      expect(scanSkillMirror({}, {})).toEqual([]);
      expect(
         scanSkillMirror({ 'a/SKILL.md': 'x' }, { 'a/SKILL.md': 'y' }).map(
            f => f.rule
         )
      ).toEqual(['skill-mirror']);
      expect(
         scanSkillMirror(
            { 'a/SKILL.md': 'x', 'a/ref.md': 'r' },
            { 'a/SKILL.md': 'x' }
         )
      ).toHaveLength(1);
      expect(scanSkillMirror({ 'a/SKILL.md': 'x' }, {})).toHaveLength(1);
   });

   describe('SCSS', () => {
      it('accepts nesting under the widget root in the global stylesheet', () => {
         const scss = `
            // comment with { braces } and a url http://example.test
            $gap: 8px;
            #{$mbw-widget-tag} {
               &, *, *::before { box-sizing: border-box; }
               .mbw-fill-screen { min-height: var(--mbw-available-height); }
               *::-webkit-scrollbar-thumb { &:hover { color: red; } }
               .a-#{'b'} { margin: $gap; }
            }
         `;
         expect(rules('src/styles.scss', scss)).toEqual([]);
      });

      it('still rejects unscoped top-level rules in SCSS', () => {
         expect(rules('src/styles.scss', 'body { margin: 0 }')).toContain(
            'error:global-selector'
         );
         expect(rules('src/styles.scss', '.card { .x { a: b } }')).toContain(
            'error:unscoped-global-css'
         );
      });

      it('checks component .scss files for page-wide rules and raw viewport heights', () => {
         expect(
            rules(widget('a.scss'), ':host { .x { min-height: 100dvh } }')
         ).toContain('error:viewport-height');
         expect(
            rules(widget('a.scss'), ':host { display: grid; &:hover { a: b } }')
         ).toEqual([]);
      });
   });

   it('passes for this widget repository', () => {
      const root = process.cwd();
      const errors = checkRepository(root).filter(f => f.level === 'error');
      expect(errors).toEqual([]);
   });
});
