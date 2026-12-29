import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      'android/**',
      'tools/figma-plugin/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.es2022,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.browser,
      },
    },
  },
  // Regla arquitectónica crítica: packages/game-engine debe permanecer 100% puro
  // y portable 1:1 a Kotlin (:core:engine), sin React, DOM, ni Node I/O.
  {
    files: ['packages/game-engine/src/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'window',
          message: 'packages/game-engine debe ser puro (portable a Kotlin). No uses window.',
        },
        {
          name: 'document',
          message: 'packages/game-engine debe ser puro (portable a Kotlin). No uses document.',
        },
        {
          name: 'localStorage',
          message: 'packages/game-engine debe ser puro (portable a Kotlin). No uses localStorage.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react*', 'node:*', 'fs', 'path', 'http', 'ws'],
              message: 'packages/game-engine no puede importar librerías de UI ni de red/SO.',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
          message: 'Usa SeededRNG inyectado en lugar de Math.random() para garantizar determinismo.',
        },
      ],
    },
  },
);
