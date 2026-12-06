module.exports = {
   displayName: 'shell',
   preset: '../../../jest.preset.js',
   setupFilesAfterEnv: ['<rootDir>/src/test-setup.ts'],
   coverageDirectory: '../../../coverage/libs/platform/shell',
   transform: {
      '^.+\\.(ts|mjs|js|html)$': [
         'jest-preset-angular',
         {
            tsconfig: '<rootDir>/tsconfig.spec.json',
            stringifyContentPathRegex: '\\.(html|svg)$'
         }
      ]
   },
   transformIgnorePatterns: ['node_modules/(?!.*\\.mjs$|@angular|@bon3)'],
   snapshotSerializers: [
      'jest-preset-angular/build/serializers/no-ng-attributes',
      'jest-preset-angular/build/serializers/ng-snapshot',
      'jest-preset-angular/build/serializers/html-comment'
   ]
};
