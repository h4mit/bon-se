// @ts-check
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';
import { existsSync } from 'node:fs';

// A widget may add rules or raise severities in eslint.widget.mjs (an array
// of flat config objects); `pnpm run verify:kit` fails when it weakens a kit
// rule. B3W_ESLINT_KIT_ONLY=1 resolves the kit rules alone for that check.
const widgetConfigFile = new URL('eslint.widget.mjs', import.meta.url);
const widgetConfig =
   process.env.B3W_ESLINT_KIT_ONLY !== '1' && existsSync(widgetConfigFile)
      ? /** @type {{ default: import('eslint').Linter.Config[] }} */ (
           await import(widgetConfigFile.href)
        ).default
      : [];

export default defineConfig(
   {
      ignores: [
         'dist/',
         'dist-cli/',
         'dist-lib/',
         'out-tsc/',
         'release/',
         'coverage/',
         'playwright-report/',
         'test-results/',
         '.lighthouseci/',
         '.angular/',
         '.history/',
         '.pnpm-store/',
         'graphify-out/',
         'node_modules/'
      ]
   },
   {
      linterOptions: {
         reportUnusedDisableDirectives: 'error',
         reportUnusedInlineConfigs: 'error'
      }
   },
   {
      files: ['**/*.ts'],
      languageOptions: {
         parserOptions: {
            projectService: true,
            tsconfigRootDir: import.meta.dirname
         }
      },
      extends: [
         eslint.configs.recommended,
         tseslint.configs.strictTypeChecked,
         tseslint.configs.stylisticTypeChecked,
         angular.configs.tsRecommended
      ],
      processor: angular.processInlineTemplates,
      rules: {
         '@angular-eslint/directive-selector': [
            'error',
            { type: 'attribute', prefix: 'mbw', style: 'camelCase' }
         ],
         '@angular-eslint/component-selector': [
            'error',
            { type: 'element', prefix: ['b3w', 'mbw'], style: 'kebab-case' }
         ],
         // Zoneless, signal-first components.
         '@angular-eslint/prefer-on-push-component-change-detection': 'error',
         '@angular-eslint/prefer-signals': 'error',
         '@angular-eslint/prefer-output-emitter-ref': 'error',
         '@angular-eslint/no-uncalled-signals': 'error',
         '@angular-eslint/consistent-component-styles': 'error',
         '@angular-eslint/no-async-lifecycle-method': 'error',
         '@angular-eslint/relative-url-prefix': 'error',
         '@angular-eslint/use-lifecycle-interface': 'error',

         '@typescript-eslint/consistent-type-imports': [
            'error',
            { fixStyle: 'inline-type-imports' }
         ],
         '@typescript-eslint/no-import-type-side-effects': 'error',
         '@typescript-eslint/no-unused-vars': [
            'error',
            { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
         ],
         '@typescript-eslint/restrict-template-expressions': [
            'error',
            { allowNumber: true }
         ],
         // Angular's HTTP pipeline throws HttpErrorResponse, not Error.
         '@typescript-eslint/only-throw-error': [
            'error',
            {
               allow: [
                  {
                     from: 'package',
                     package: '@angular/common',
                     name: 'HttpErrorResponse'
                  }
               ]
            }
         ],
         // Angular classes are configured through decorators.
         '@typescript-eslint/no-extraneous-class': [
            'error',
            { allowWithDecorator: true }
         ],

         eqeqeq: ['error', 'always', { null: 'ignore' }],
         'no-console': ['error', { allow: ['warn', 'error'] }],
         'no-debugger': 'error',
         'no-alert': 'error',
         'no-eval': 'error',
         'no-new-func': 'error',
         'no-param-reassign': 'error',
         'no-return-assign': 'error',
         'object-shorthand': 'error',
         'prefer-const': 'error',
         'prefer-template': 'error'
      }
   },
   {
      files: ['**/*.spec.ts', 'e2e/**/*.ts'],
      languageOptions: {
         globals: { ...globals.node }
      },
      rules: {
         // Test doubles and fixtures intentionally use loose shapes.
         '@typescript-eslint/no-explicit-any': 'off',
         '@typescript-eslint/no-unsafe-argument': 'off',
         '@typescript-eslint/no-unsafe-assignment': 'off',
         '@typescript-eslint/no-unsafe-call': 'off',
         '@typescript-eslint/no-unsafe-member-access': 'off',
         '@typescript-eslint/no-unsafe-return': 'off',
         '@typescript-eslint/no-non-null-assertion': 'off',
         '@typescript-eslint/unbound-method': 'off',
         '@typescript-eslint/no-empty-function': 'off',
         // Test doubles implement async interfaces without awaiting.
         '@typescript-eslint/require-await': 'off'
      }
   },
   {
      // Global declaration files cannot use top-level imports without
      // becoming modules, so `import()` types are the correct form here.
      files: ['**/*.d.ts'],
      rules: {
         '@typescript-eslint/consistent-type-imports': [
            'error',
            { disallowTypeAnnotations: false }
         ]
      }
   },
   {
      files: ['**/*.{js,mjs,cjs}'],
      extends: [eslint.configs.recommended],
      languageOptions: {
         ecmaVersion: 'latest',
         sourceType: 'module',
         globals: { ...globals.node }
      },
      rules: {
         eqeqeq: ['error', 'always', { null: 'ignore' }],
         'no-unused-vars': [
            'error',
            { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
         ],
         'prefer-const': 'error'
      }
   },
   {
      files: ['**/*.html'],
      extends: [
         angular.configs.templateRecommended,
         angular.configs.templateAccessibility
      ],
      rules: {
         '@angular-eslint/template/prefer-control-flow': 'error',
         '@angular-eslint/template/prefer-self-closing-tags': 'error',
         // The build inlines public assets as data URLs, which NgOptimizedImage
         // rejects (NG02952); use a plain src with width and height instead.
         '@angular-eslint/template/prefer-ngsrc': 'off',
         '@angular-eslint/template/no-any': 'error',
         '@angular-eslint/template/button-has-type': 'error',
         '@angular-eslint/template/no-duplicate-attributes': 'error',
         '@angular-eslint/template/no-interpolation-in-attributes': 'error',
         '@angular-eslint/template/prefer-template-literal': 'error'
      }
   },
   {
      files: ['projects/widget/src/lib/design-elements.ts'],
      rules: {
         '@angular-eslint/directive-selector': [
            'error',
            { type: 'element', prefix: 'bon3', style: 'kebab-case' }
         ]
      }
   },
   ...widgetConfig
);
