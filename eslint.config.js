import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

const forbid = (group, message) => ({ 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] })

export default defineConfig(
  globalIgnores(['dist', 'node_modules', 'test-results', 'playwright-report']),
  tseslint.configs.strict,
  { rules: { '@typescript-eslint/no-non-null-assertion': 'off' } },
  { files: ['src/**/*.{ts,tsx}'], extends: [reactHooks.configs.flat.recommended] },

  // Module boundaries. See docs/ARCHITECTURE.md.
  { files: ['src/i18n/**'], rules: forbid(['../*', 'react', 'react-dom'], 'i18n is reusable and depends on nothing.') },
  { files: ['src/aero/**'], rules: forbid(['../*'], 'The Aero design system is reusable and depends only on React.') },
  { files: ['src/persistence/**'], rules: forbid(['../*', 'react', 'react-dom'], 'Persistence is reusable and never touches the interface.') },
  {
    files: ['src/{core,engine,knowledge,exercises,exams,progress,world}/**'],
    rules: forbid(['react', 'react-dom', '**/ui/**', '**/aero/**', '**/i18n/**', '**/persistence/**'], 'Domain modules are pure: no interface, language or storage.'),
  },

  // All visible text comes from the message catalogs.
  {
    files: ['src/ui/**/*.tsx', 'src/aero/**/*.tsx'],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: 'JSXText[value=/\\p{L}/u]', message: 'Use a message from the catalog.' },
        { selector: 'JSXAttribute[name.name=/^(aria-label|title|alt|placeholder)$/] > Literal[value=/\\p{L}/u]', message: 'Use a message from the catalog.' },
      ],
    },
  },
)
