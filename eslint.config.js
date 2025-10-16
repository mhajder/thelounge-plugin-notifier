const globals = require('globals');
const js = require('@eslint/js');

const { FlatCompat } = require('@eslint/eslintrc');

const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
});

module.exports = [
  ...compat.extends('eslint:recommended', 'prettier'),
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },

      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {},
    },
  },
  {
    files: ['tests/**/*.js'],

    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },

    rules: {
      'no-console': 'off',
    },
  },
];
