import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/', '**/node_modules/', 'app/src/api/schema.d.ts', 'landing/public/', '.claude/'] },
  {
    // Build scripts (Node).
    files: ['scripts/**/*.mjs', 'landing/scripts/**/*.mjs', 'landing/vite.config.js', 'landing/csp.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
  {
    // The landing page's scripts, and its markup (src/page, run by Vite in
    // Node at build time but written for no runtime in particular). The
    // climb (src/climb.js) is the old scene kept as it was written, so only
    // real mistakes are errors here.
    files: ['landing/src/**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: { ...globals.browser, THREE: 'readonly' } },
    rules: { 'no-empty': ['error', { allowEmptyCatch: true }], 'no-unused-vars': 'off', 'no-redeclare': 'off' },
  },
  {
    // The app.
    files: ['app/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended, reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
);
