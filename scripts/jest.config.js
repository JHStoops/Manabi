const base = require('../jest.config.base');

// #544: the repository's own scripts; not a workspace, so `npm test` runs them by this file.
module.exports = {
  ...base,
  displayName: 'scripts',
  rootDir: __dirname,
  testMatch: ['<rootDir>/*.test.ts'],
};
