module.exports = [{
  files: ['**/*.js'],
  languageOptions: { sourceType: 'commonjs' },
  rules: {
    'no-dupe-keys': 'error',
    'no-duplicate-case': 'error',
    'no-fallthrough': 'error',
    'no-unreachable': 'error',
    'no-unsafe-finally': 'error',
    'no-constant-binary-expression': 'error',
    'no-async-promise-executor': 'error',
    'no-self-assign': 'error',
    'use-isnan': 'error',
    'valid-typeof': 'error',
    'eqeqeq': ['error', 'smart']
  }
}];
