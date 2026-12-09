// ESLint flat config (https://docs.expo.dev/guides/using-eslint/). Run with `npm run lint` or `npx expo lint`.
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')

module.exports = defineConfig([
  expoConfig,
  {
    // assets/engine holds the bundled Stockfish build; generated content lives in src/content (JSON, not linted).
    ignores: ['dist/*', '.expo/*', 'web-build/*', 'assets/engine/*', 'node_modules/*'],
  },
  {
    // These rules check readiness for the React Compiler, which this app does not enable (see app.json). The app
    // deliberately keeps live game state in refs and mutates the shared progress store (src/lib/store.ts), so they
    // are reported as warnings, not errors. Turn them back to errors if the compiler is ever switched on.
    rules: {
      'react-hooks/refs': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
])
