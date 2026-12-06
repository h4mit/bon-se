const { join } = require('node:path');
const nxPreset = require('@nx/jest/preset').default;

module.exports = {
   ...nxPreset,
   moduleNameMapper: {
      ...nxPreset.moduleNameMapper,
      // Teyf web components (Lit/Shoelace ESM) are not needed in jsdom tests.
      '^@teyf/design-system/(?:base|banking|features)/.+$': join(
         __dirname,
         'tools/jest/teyf-component.stub.js'
      )
   }
};
