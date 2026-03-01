module.exports = {
  testEnvironment: 'node',
  coverageDirectory: 'coverage',
  collectCoverageFrom: [
    '*.js',
    '!*.test.js',
    '!jest.config.js',
    '!*-example.js',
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
    '^/opt/nodejs/index$': '<rootDir>/__mocks__/lambda-layers.js',
  },
};
