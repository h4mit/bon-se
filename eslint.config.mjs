// ========================================================================
// Nx + Angular 22 + NestJS + TypeScript + HTML (Flat Config)
// Enforces Angular control flow, standalone APIs, signals, Nx module
// boundaries, NestJS DI, DTO validation and type-safe async code.
//
// Production gate: every lint target runs with --max-warnings=0, so a
// warning fails CI exactly like an error. Formatting belongs to Prettier
// (`pnpm run prettier:check`), never to ESLint.
// ========================================================================

import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

import angular from '@angular-eslint/eslint-plugin';
import angularEslint from 'angular-eslint';

import nestjs from '@darraghor/eslint-plugin-nestjs-typed';

import prettier from 'eslint-config-prettier';

import globals from 'globals';

import nx from '@nx/eslint-plugin';

// ========================================================================
// NestJS Configuration
// ========================================================================

const NESTJS_ROOTS = ['apps/bon3-control'];

const NESTJS_FILES = NESTJS_ROOTS.map(root => `${root}/**/*.ts`);

const NESTJS_TEST_FILES = NESTJS_ROOTS.flatMap(root => [
   `${root}/**/*.spec.ts`,
   `${root}/**/*.test.ts`,
   `${root}/**/*.e2e-spec.ts`,
   `${root}/test/**/*.ts`
]);

const NESTJS_USES_SWAGGER = false;

/** Specs and test fixtures, where mocks may use `any` and non-null `!`. */
const TEST_FILES = [
   '**/*.spec.ts',
   '**/*.test.ts',
   '**/*.e2e-spec.ts',
   '**/*.test-helpers.ts',
   '**/test-setup.ts'
];

const BARE_RETURN = {
   selector: 'ReturnStatement[argument=null]',
   message: 'No bare `return;`: invert the condition or return a value instead.'
};

const INLINE_TYPES = [
   'TSInterfaceDeclaration',
   'TSTypeAliasDeclaration',
   'TSEnumDeclaration'
].flatMap(declaration => [
   {
      selector: `Program > ${declaration}`,
      message: 'Declare types in a file under a `types/` folder.'
   },
   {
      selector: `Program > ExportNamedDeclaration > ${declaration}`,
      message: 'Declare types in a file under a `types/` folder.'
   }
]);

export default [
   // ============================================================
   // Base Nx Angular Config
   // ============================================================
   ...nx.configs['flat/angular'],

   // The @nx plugin is shared by every file type: project configs apply
   // `@nx/dependency-checks` to package.json files.
   { plugins: { '@nx': nx } },

   // ============================================================
   // TypeScript Files
   // ============================================================
   {
      files: ['**/*.ts'],

      languageOptions: {
         parser: tsParser,
         sourceType: 'module'
      },

      plugins: {
         '@typescript-eslint': tseslint,
         '@angular-eslint': angular
      },

      rules: {
         // --------------------------------------------------------
         // TypeScript Recommended Rules
         // --------------------------------------------------------
         ...tseslint.configs.recommended.rules,
         ...tseslint.configs.stylistic.rules,

         // --------------------------------------------------------
         // Angular Rules
         // --------------------------------------------------------
         '@angular-eslint/prefer-standalone': 'error',
         '@angular-eslint/component-max-inline-declarations': [
            'error',
            { template: 0, styles: 0 }
         ],
         '@angular-eslint/prefer-signals': 'warn',
         '@angular-eslint/prefer-on-push-component-change-detection': 'error',
         '@angular-eslint/prefer-output-readonly': 'warn',

         // --------------------------------------------------------
         // Angular Selector Rules
         // --------------------------------------------------------

         // --------------------------------------------------------
         // Nx Module Boundaries
         // --------------------------------------------------------
         '@nx/enforce-module-boundaries': [
            'error',
            {
               enforceBuildableLibDependency: true,

               allow: [
                  '^.*/eslint(\\.base)?\\.config\\.[cm]?js$',
                  '^.*/vite\\.config\\.[cm]?ts$',
                  '^.*/jest\\.config\\.[cm]?ts$',
                  '^@angular/.*',
                  '^rxjs.*'
               ],

               depConstraints: [
                  {
                     sourceTag: 'scope:platform',
                     onlyDependOnLibsWithTags: [
                        'scope:platform',
                        'scope:control',
                        'scope:internal'
                     ]
                  },
                  {
                     sourceTag: 'type:feature',
                     onlyDependOnLibsWithTags: [
                        'type:core',
                        'type:ui',
                        'type:runtime',
                        'type:contracts',
                        'type:util',
                        'type:feature'
                     ]
                  },
                  {
                     sourceTag: 'type:shell',
                     onlyDependOnLibsWithTags: [
                        'type:core',
                        'type:ui',
                        'type:design-system',
                        'type:runtime',
                        'type:feature',
                        'type:client',
                        'type:contracts'
                     ]
                  },
                  {
                     sourceTag: 'type:ui',
                     onlyDependOnLibsWithTags: [
                        'type:design-system',
                        'type:core',
                        'type:contracts',
                        'type:util'
                     ]
                  },
                  {
                     sourceTag: 'scope:backend',
                     onlyDependOnLibsWithTags: [
                        'scope:control',
                        'scope:backend',
                        'scope:internal'
                     ]
                  },
                  {
                     sourceTag: 'scope:admin',
                     onlyDependOnLibsWithTags: [
                        'scope:platform',
                        'scope:control',
                        'scope:internal'
                     ]
                  },
                  {
                     sourceTag: 'scope:consumer',
                     onlyDependOnLibsWithTags: [
                        'scope:platform',
                        'scope:control',
                        'scope:widget',
                        'scope:internal'
                     ]
                  },
                  {
                     sourceTag: 'scope:tooling',
                     onlyDependOnLibsWithTags: [
                        'scope:platform',
                        'scope:control',
                        'scope:widget',
                        'scope:tooling',
                        'scope:internal'
                     ]
                  },
                  {
                     sourceTag: 'type:contracts',
                     onlyDependOnLibsWithTags: ['type:contracts']
                  },
                  {
                     sourceTag: 'type:validators',
                     onlyDependOnLibsWithTags: [
                        'type:contracts',
                        'type:validators',
                        'type:util'
                     ]
                  },
                  {
                     sourceTag: 'type:core',
                     notDependOnLibsWithTags: [
                        'type:app',
                        'type:runtime',
                        'type:client',
                        'type:widget',
                        'type:feature',
                        'type:tool'
                     ]
                  },
                  {
                     sourceTag: 'type:runtime',
                     notDependOnLibsWithTags: [
                        'type:app',
                        'type:feature',
                        'type:tool'
                     ]
                  },
                  {
                     sourceTag: 'type:client',
                     onlyDependOnLibsWithTags: [
                        'type:core',
                        'type:contracts',
                        'type:validators',
                        'type:client',
                        'type:util'
                     ]
                  },
                  {
                     sourceTag: 'scope:widget',
                     onlyDependOnLibsWithTags: [
                        'scope:platform',
                        'scope:widget',
                        'scope:control'
                     ]
                  },
                  {
                     sourceTag: 'platform:backend',
                     notDependOnLibsWithTags: ['platform:web']
                  },
                  {
                     sourceTag: 'platform:shared',
                     notDependOnLibsWithTags: [
                        'platform:web',
                        'platform:backend'
                     ]
                  },
                  {
                     sourceTag: 'distribution:publishable',
                     notDependOnLibsWithTags: [
                        'distribution:workspace',
                        'scope:internal',
                        'scope:consumer',
                        'scope:admin',
                        'scope:backend',
                        'scope:tooling'
                     ]
                  }
               ]
            }
         ],

         // --------------------------------------------------------
         // TypeScript Preferences
         // --------------------------------------------------------
         '@typescript-eslint/no-explicit-any': 'error',
         '@typescript-eslint/no-non-null-assertion': 'error',
         '@typescript-eslint/no-empty-function': 'off',
         '@typescript-eslint/no-unused-vars': [
            'error',
            {
               argsIgnorePattern: '^_',
               varsIgnorePattern: '^_',
               caughtErrors: 'none'
            }
         ],
         '@typescript-eslint/no-shadow': 'error',
         '@typescript-eslint/no-empty-interface': 'error',

         // --------------------------------------------------------
         // JavaScript Safety
         // --------------------------------------------------------
         eqeqeq: ['error', 'smart'],
         'no-eval': 'error',
         'no-implied-eval': 'error',
         'no-new-func': 'error',
         'no-debugger': 'error',
         'no-alert': 'error',
         'no-var': 'error',
         'no-param-reassign': 'error',
         'no-console': ['error', { allow: ['warn', 'error'] }],
         'prefer-const': 'error',
         'prefer-template': 'error',
         'object-shorthand': 'error',
         'max-lines': ['error', 500]
      }
   },

   // ============================================================
   // Code Organization (apps and libs)
   // Types live in `types/` folders, never inline in components,
   // services or helpers; functions never end in a bare `return;`.
   // ============================================================
   {
      files: ['**/*.ts'],
      rules: {
         'no-restricted-syntax': ['error', BARE_RETURN, ...INLINE_TYPES]
      }
   },
   {
      files: ['**/types/**/*.ts', '**/*.d.ts', ...TEST_FILES],
      rules: {
         'no-restricted-syntax': ['error', BARE_RETURN]
      }
   },

   // ============================================================
   // Test Files (all projects)
   // ============================================================
   {
      files: TEST_FILES,
      rules: {
         '@typescript-eslint/no-explicit-any': 'off',
         '@typescript-eslint/no-non-null-assertion': 'off',
         'max-lines': 'off'
      }
   },

   // ============================================================
   // NestJS TypeScript Files
   // ============================================================
   {
      files: NESTJS_FILES,

      languageOptions: {
         parser: tsParser,

         globals: {
            ...globals.node
         },

         ecmaVersion: 2022,
         sourceType: 'module',

         parserOptions: {
            projectService: true,
            tsconfigRootDir: import.meta.dirname
         }
      },

      plugins: {
         '@typescript-eslint': tseslint,
         '@darraghor/nestjs-typed': nestjs
      },

      rules: {
         // --------------------------------------------------------
         // NestJS Recommended Rules
         // --------------------------------------------------------
         ...nestjs.configs.flatRecommended.rules,

         ...(!NESTJS_USES_SWAGGER ? nestjs.configs.flatNoSwagger.rules : {}),

         // --------------------------------------------------------
         // Dependency Injection
         // --------------------------------------------------------
         '@angular-eslint/prefer-inject': 'off',
         '@typescript-eslint/no-require-imports': 'off',

         // The backend logs through Nest's Logger (structured, correlated).
         'no-console': 'error',

         '@darraghor/nestjs-typed/injectable-should-be-provided': 'off',

         '@darraghor/nestjs-typed/provided-injected-should-match-factory-parameters':
            'error',

         '@darraghor/nestjs-typed/use-injectable-provided-token': 'error',

         // --------------------------------------------------------
         // Controllers and Routes
         // --------------------------------------------------------
         '@darraghor/nestjs-typed/param-decorator-name-matches-route-param':
            'error',

         '@darraghor/nestjs-typed/no-duplicate-decorators': 'error',

         // --------------------------------------------------------
         // DTO Validation
         // --------------------------------------------------------
         '@darraghor/nestjs-typed/validate-nested-of-array-should-set-each':
            'error',

         '@darraghor/nestjs-typed/validated-non-primitive-property-needs-type-decorator':
            'off',

         '@darraghor/nestjs-typed/all-properties-are-whitelisted': 'error',

         '@darraghor/nestjs-typed/all-properties-have-explicit-defined':
            'error',

         '@darraghor/nestjs-typed/validation-pipe-should-use-forbid-unknown':
            'error',

         // --------------------------------------------------------
         // NestJS Architecture
         // --------------------------------------------------------
         '@darraghor/nestjs-typed/use-dependency-injection': 'error',

         '@darraghor/nestjs-typed/sort-module-metadata-arrays': 'error',

         '@darraghor/nestjs-typed/use-correct-endpoint-naming-convention':
            'off',

         '@darraghor/nestjs-typed/api-methods-should-be-guarded': 'off',

         // --------------------------------------------------------
         // Type-Aware Async Rules
         // --------------------------------------------------------
         '@typescript-eslint/no-floating-promises': 'error',
         '@typescript-eslint/await-thenable': 'error',

         '@typescript-eslint/no-misused-promises': [
            'error',
            {
               checksVoidReturn: {
                  arguments: false,
                  attributes: false
               }
            }
         ],

         '@typescript-eslint/require-await': 'error',

         // --------------------------------------------------------
         // Type Safety
         // --------------------------------------------------------
         '@typescript-eslint/consistent-type-imports': [
            'error',
            {
               prefer: 'type-imports',
               fixStyle: 'inline-type-imports'
            }
         ],

         '@typescript-eslint/explicit-module-boundary-types': 'off',
         '@typescript-eslint/no-invalid-void-type': 'error',
         '@typescript-eslint/no-unnecessary-condition': 'off',
         '@typescript-eslint/no-unnecessary-type-assertion': 'error',

         // --------------------------------------------------------
         // Runtime Safety
         // --------------------------------------------------------
         '@typescript-eslint/only-throw-error': 'error',
         '@typescript-eslint/no-unsafe-argument': 'error',
         '@typescript-eslint/no-unsafe-assignment': 'error',
         '@typescript-eslint/no-unsafe-call': 'error',
         '@typescript-eslint/no-unsafe-member-access': 'error',
         '@typescript-eslint/no-unsafe-return': 'error'
      }
   },

   // ============================================================
   // NestJS Test Files
   // ============================================================
   {
      files: NESTJS_TEST_FILES,

      languageOptions: {
         globals: {
            ...globals.node,
            ...globals.jest
         }
      },

      rules: {
         '@typescript-eslint/no-explicit-any': 'off',
         '@typescript-eslint/no-unsafe-argument': 'off',
         '@typescript-eslint/no-unsafe-assignment': 'off',
         '@typescript-eslint/no-unsafe-call': 'off',
         '@typescript-eslint/no-unsafe-member-access': 'off',
         '@typescript-eslint/no-unsafe-return': 'off',
         '@typescript-eslint/unbound-method': 'off',

         '@darraghor/nestjs-typed/injectable-should-be-provided': 'off'
      }
   },

   // ============================================================
   // Angular Templates
   // ============================================================
   // The presets carry the template parser; scope them to templates only.
   ...[
      ...angularEslint.configs.templateRecommended,
      ...angularEslint.configs.templateAccessibility
   ].map(config => ({ ...config, files: ['**/*.html'] })),
   {
      files: ['**/*.html'],

      rules: {
         '@angular-eslint/template/prefer-control-flow': 'error',
         '@angular-eslint/template/prefer-self-closing-tags': 'error',
         '@angular-eslint/template/button-has-type': 'error',
         '@angular-eslint/template/eqeqeq': 'error',
         '@angular-eslint/template/use-track-by-function': 'error'
      }
   },

   // ============================================================
   // Global Ignores
   // ============================================================
   {
      ignores: [
         'dist/**',
         'dist-lib/**',
         '**/dist-lib/**',
         'tmp/**',
         'coverage/**',
         'node_modules/**',
         '.angular/**',
         '.nx/**',
         '.idea/**',
         '.vscode/**',
         '.cursor/**',
         '.agents/**',
         '.gemini/**',
         '.claude/**',
         '.codex/**',
         '.opencode/**',
         '.husky/**',
         '.git/**',
         '.history/**',
         'graphify-out/**',
         // Subtree of the widget-kit repo: linted by its own config upstream.
         'tools/widget-kit/angular-routing-template/**',
         'uploads/**',
         '.lintstagedrc.cjs',
         '.commitlintrc.json',
         '*.config.ts',
         'commitlint.config.*',
         'jest.config.*',
         '*.lock',
         '**/test-output',
         '**/vitest.config.*.timestamp*',
         'ios/**',
         'android/**'
      ]
   },

   // ============================================================
   // Prettier owns formatting: turn off every conflicting rule.
   // ============================================================
   prettier
];
