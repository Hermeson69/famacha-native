const preset = require('tempest-react-native-sdk/jest-preset');

module.exports = {
  preset: 'tempest-react-native-sdk',
  moduleNameMapper: {
    ...preset.moduleNameMapper,
    '^@/assets/(.*)$': '<rootDir>/assets/$1',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};
