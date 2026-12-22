const preset = require('tempest-react-native-sdk/jest-preset');

module.exports = {
  preset: 'tempest-react-native-sdk',
  resolver: 'react-native-reanimated/jest/resolver',
  setupFiles: [
    ...(preset.setupFiles ?? []),
    'react-native-gesture-handler/jestSetup',
    '<rootDir>/jest.setup.js',
  ],
  moduleNameMapper: {
    ...preset.moduleNameMapper,
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
