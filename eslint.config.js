import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

const native = { group: ['@capacitor/*'], message: 'Only src/platform talks to Android.' }
const forbid = (group, message) => ({ 'no-restricted-imports': ['error', { patterns: [native, { group, message }] }] })

export default defineConfig(
  globalIgnores(['dist', 'dist-android', 'android', 'node_modules', 'test-results', 'playwright-report']),
  tseslint.configs.strict,
  { rules: { '@typescript-eslint/no-non-null-assertion': 'off' } },
  { files: ['src/**/*.{ts,tsx}'], extends: [reactHooks.configs.flat.recommended] },

  // Module boundaries. See docs/ARCHITECTURE.md.
  { files: ['src/**'], ignores: ['src/platform/**'], rules: { 'no-restricted-imports': ['error', { patterns: [native] }] } },
  { files: ['src/platform/**'], rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['../*', 'react', 'react-dom'], message: 'Platform adapters know nothing about the app.' }] }] } },
  { files: ['src/i18n/**'], rules: forbid(['../*', 'react', 'react-dom'], 'i18n is reusable and depends on nothing.') },
  { files: ['src/design/**'], rules: forbid(['../*'], 'The design system is reusable and depends only on React.') },
  { files: ['src/persistence/**'], rules: forbid(['../*', 'react', 'react-dom'], 'Persistence is reusable and never touches the interface.') },
  { files: ['src/app/**'], rules: forbid(['react', 'react-dom', '**/ui/**', '**/design/**', '**/platform/**', '**/i18n/**'], 'The app layer joins study and storage. What it needs from the platform is passed in.') },
  {
    files: ['src/{core,engine,knowledge,exercises,exams,study,progress,world}/**'],
    rules: forbid(['react', 'react-dom', '**/ui/**', '**/design/**', '**/platform/**', '**/i18n/**', '**/persistence/**'], 'Domain modules are pure: no interface, language or storage.'),
  },

  // The same log must give the same plan on every device. See src/core/exact.ts.
  {
    files: ['src/engine/**'],
    rules: {
      'no-restricted-properties': ['error', ...['exp', 'expm1', 'log', 'log2', 'log10', 'log1p', 'pow', 'tanh', 'random'].map((property) => ({ object: 'Math', property, message: 'Browsers may disagree on it. Use src/core/exact.ts.' }))],
      'no-restricted-syntax': ['error', { selector: 'BinaryExpression[operator="**"]', message: 'Browsers may disagree on it. Use src/core/exact.ts.' }],
    },
  },

  // All visible text comes from the message catalogs.
  {
    files: ['src/ui/**/*.tsx', 'src/design/**/*.tsx'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: 'JSXText[value=/\\p{L}/u]', message: 'Use a message from the catalog.' },
        { selector: 'JSXAttribute[name.name=/^(aria-label|title|alt|placeholder)$/] > Literal[value=/\\p{L}/u]', message: 'Use a message from the catalog.' },
      ],
    },
  },
)
