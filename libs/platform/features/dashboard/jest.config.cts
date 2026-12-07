module.exports = {
   displayName: 'dashboard',
   preset: '../../../../jest.preset.js',
   setupFilesAfterEnv: ['<rootDir>/src/test-setup.ts'],
   coverageDirectory: '../../../../coverage/libs/platform/features/dashboard',
   moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
   transform: {
      '^.+\\.(ts|mjs|js|html)$': [
         'jest-preset-angular',
         {
            tsconfig: '<rootDir>/tsconfig.spec.json',
            stringifyContentPathRegex: '\\.(html|svg)$'
         }
      ]
   },
   transformIgnorePatterns: [
      'node_modules/(?!.*\\.mjs$|@angular|@bon3|lit(?:/|-)|@lit(?:/|-labs/))'
   ],
   snapshotSerializers: [
      'jest-preset-angular/build/serializers/no-ng-attributes',
      'jest-preset-angular/build/serializers/ng-snapshot',
      'jest-preset-angular/build/serializers/html-comment'
   ]
};
