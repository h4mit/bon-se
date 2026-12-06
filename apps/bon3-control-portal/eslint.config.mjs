import nx from '@nx/eslint-plugin';
import baseConfig from '../../eslint.config.mjs';

export default [
   ...nx.configs['flat/angular'],
   ...nx.configs['flat/angular-template'],
   ...baseConfig,
   {
      files: ['**/*.ts'],
      rules: {
         '@angular-eslint/directive-selector': [
            'warn',
            {
               type: 'attribute',
               prefix: 'mcp',
               style: 'camelCase'
            }
         ],
         '@angular-eslint/component-selector': [
            'warn',
            {
               type: 'element',
               prefix: 'mcp',
               style: 'kebab-case'
            }
         ]
      }
   },
   {
      files: ['**/*.html'],
      rules: {}
   }
];
