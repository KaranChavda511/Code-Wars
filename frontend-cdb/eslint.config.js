import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import { reactRefresh } from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite(),
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: globals.browser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      // ESLint 10 tracks JSX usage itself, so no capitalised-name exemption is needed.
      'no-unused-vars': ['error', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }],
      // Each context file exports its provider plus the hook that reads it.
      'react-refresh/only-export-components': [
        'error',
        { allowConstantExport: true, allowExportNames: [
          'useAuth',
          'useSocket',
          'useChallenges',
          'useTheme',
          'useConfirm',
          'usePalette',
          'usePaletteActions',
          'useNavigationGuard',
          'useLogout',
          'useActiveBattle',
          'verdictKind',
          'router',
        ] },
      ],
    },
  },
  {
    files: ['vite.config.js', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
]);
