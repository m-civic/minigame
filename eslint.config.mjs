import { createRequire } from 'node:module';

// Resolves MegaLinter's bundled parser/plugins through NODE_PATH as well.
const require = createRequire(import.meta.url);
const tsParser = require('@typescript-eslint/parser');
const tsPlugin = require('@typescript-eslint/eslint-plugin');

export default [{
  files: ['**/*.{ts,tsx,js,mjs,cjs}'],
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } }
  },
  plugins: { '@typescript-eslint': tsPlugin },
  rules: {
    'no-unreachable': 'error',
    'no-constant-condition': ['error', { checkLoops: false }],
    'no-unsafe-finally': 'error',
    'no-ex-assign': 'error',
    'no-empty': ['error', { allowEmptyCatch: false }],
    'no-useless-catch': 'error',
    'no-unused-vars': 'off',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
    complexity: ['error', 25]
  }
}];
