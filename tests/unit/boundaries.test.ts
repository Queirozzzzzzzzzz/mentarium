import { ESLint } from 'eslint'
import { beforeAll, expect, test } from 'vitest'

const eslint = new ESLint()
const rules = async (filePath: string, code: string) => (await eslint.lintText(code, { filePath }))[0]!.messages.map((message) => message.ruleId)

// The first run loads ESLint and its plugins, which is slow on a busy machine.
beforeAll(() => rules('src/ui/x.ts', ''), 60_000)

test.each([
  ['src/engine/x.ts', "import 'react'"],
  ['src/engine/x.ts', "import '../ui/App.tsx'"],
  ['src/world/x.ts', "import '../persistence/preferences.ts'"],
  ['src/i18n/x.ts', "import '../ui/App.tsx'"],
  ['src/design/x.ts', "import '../i18n/index.ts'"],
  ['src/ui/x.ts', "import '@capacitor/core'"],
  ['src/engine/x.ts', "import '@capacitor/app'"],
  ['src/platform/x.ts', "import '../ui/App.tsx'"],
  ['src/persistence/x.ts', "import '../design/index.ts'"],
  ['src/study/x.ts', "import '../persistence/store.ts'"],
  ['src/app/x.ts', "import '../ui/App.tsx'"],
  ['src/app/x.ts', "import 'react'"],
])('%s may not contain %s', async (file, code) => expect(await rules(file, code)).toContain('no-restricted-imports'))

test.each([
  ['src/ui/x.ts', "import '../design/index.ts'"],
  ['src/app/x.ts', "import '../persistence/store.ts'"],
  ['src/platform/x.ts', "import '@capacitor/app'"],
])('%s may contain %s', async (file, code) => expect(await rules(file, code)).toEqual([]))

test.each([['Math.exp(1)', 'no-restricted-properties'], ['Math.random()', 'no-restricted-properties'], ['2 ** 0.5', 'no-restricted-syntax']])('the engine may not use %s', async (code, rule) => {
  expect(await rules('src/engine/x.ts', `export const x = ${code}`)).toContain(rule)
})

test.each(['export const X = () => <p>Olá</p>', 'export const X = () => <img alt="Tree" />'])('literal interface text is rejected: %s', async (code) => {
  expect(await rules('src/ui/X.tsx', code)).toContain('no-restricted-syntax')
})
