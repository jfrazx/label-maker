import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  // `.claude` can hold nested worktrees.
  globalIgnores(['dist/**', 'coverage/**', '.claude/**']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['test/**/*.ts'],
    rules: {
      // Chai assertions such as `.to.be.undefined` are bare expressions.
      '@typescript-eslint/no-unused-expressions': 'off',
    },
  },
  prettier,
]);
