module.exports = {
   displayName: 'metabase-control',
   preset: '../../jest.preset.js',
   testEnvironment: 'node',
   transform: {
      '^.+\\.[tj]s$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.spec.json' }]
   },
   setupFiles: ['<rootDir>/src/test-environment.ts'],
   moduleFileExtensions: ['ts', 'js'],
   coverageDirectory: '../../coverage/apps/metabase-control'
};
