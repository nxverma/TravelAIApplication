module.exports = {
  testEnvironment: 'node',
  coverageDirectory: 'coverage',
  collectCoverageFrom: [
    '*.js',
    '!*.test.js',
    '!jest.config.js',
    '!coverage/**',
  ],
  testMatch: [
    '**/*.test.js',
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  moduleNameMapper: {
    '^/opt/nodejs/index$': '<rootDir>/__mocks__/opt/nodejs/index.js',
  },
};
