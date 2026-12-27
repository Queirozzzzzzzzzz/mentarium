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
  ['src/aero/x.ts', "import '../i18n/index.ts'"],
  ['src/persistence/x.ts', "import '../aero/index.ts'"],
])('%s may not contain %s', async (file, code) => expect(await rules(file, code)).toContain('no-restricted-imports'))

test('allowed imports pass', async () => expect(await rules('src/ui/x.ts', "import '../aero/index.ts'")).toEqual([]))

test.each(['export const X = () => <p>Olá</p>', 'export const X = () => <img alt="Tree" />'])('literal interface text is rejected: %s', async (code) => {
  expect(await rules('src/ui/X.tsx', code)).toContain('no-restricted-syntax')
})
