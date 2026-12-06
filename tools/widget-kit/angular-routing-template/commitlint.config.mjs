/** @type {import('@commitlint/types').UserConfig} */
const config = {
   extends: ['@commitlint/config-conventional'],
   rules: {
      'type-enum': [
         2,
         'always',
         [
            'ci',
            'chore',
            'docs',
            'feat',
            'fix',
            'perf',
            'refactor',
            'revert',
            'style',
            'test'
         ]
      ],
      'scope-enum': [
         2,
         'always',
         [
            'app',
            'admin',
            'backend',
            'consumer',
            'control',
            'internal',
            'meta',
            'tooling',
            'widget'
         ]
      ],
      'scope-empty': [2, 'never']
   }
};

export default config;
