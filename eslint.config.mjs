import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import importPlugin from 'eslint-plugin-import';
import unusedImports from 'eslint-plugin-unused-imports';
import prettierConfig from 'eslint-config-prettier';

/**
 * Flat ESLint config for the AI Restaurant Recommendation Platform.
 *
 * Layer order matters — later entries override earlier ones:
 * 1. next/core-web-vitals  — Next.js recommended rules
 * 2. next/typescript       — TypeScript-aware Next.js rules (sets @typescript-eslint parser)
 * 3. Import ordering       — import/order + import/no-duplicates
 * 4. Custom quality rules  — no-explicit-any, consistent-type-imports, unused-imports
 * 5. eslint-config-prettier — disables all formatting rules that conflict with Prettier
 */
const eslintConfig = defineConfig([
  // ── Base: Next.js recommended ──────────────────────────────────────────────
  ...nextVitals,
  ...nextTs,

  // ── Import ordering ────────────────────────────────────────────────────────
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mts'],
    plugins: {
      import: importPlugin,
    },
    rules: {
      'import/order': [
        'error',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            'parent',
            'sibling',
            'index',
            'object',
            'type',
          ],
          pathGroups: [
            {
              pattern: '@/**',
              group: 'internal',
              position: 'before',
            },
          ],
          pathGroupsExcludedImportTypes: ['builtin'],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'import/no-duplicates': 'error',
    },
  },

  // ── Custom TypeScript quality rules ────────────────────────────────────────
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mts'],
    plugins: {
      'unused-imports': unusedImports,
    },
    rules: {
      // Enforce explicit types over `any`
      '@typescript-eslint/no-explicit-any': 'error',

      // Prefer `import type` for type-only imports (enables tree-shaking)
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],

      // Warn on non-null assertions — they're usually avoidable
      '@typescript-eslint/no-non-null-assertion': 'warn',

      // Unused variables: base rule off, replaced by the plugin below
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'off',

      // Unused imports: auto-removable via --fix
      'unused-imports/no-unused-imports': 'error',
      'unused-imports/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          varsIgnorePattern: '^_',
          args: 'after-used',
          argsIgnorePattern: '^_',
        },
      ],
    },
  },

  // ── Prettier: disable all formatting rules (run `npm run format` instead) ──
  prettierConfig,

  // ── Ignore patterns ────────────────────────────────────────────────────────
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'dist/**',
    'coverage/**',
    'next-env.d.ts',
    'node_modules/**',
  ]),
]);

export default eslintConfig;
