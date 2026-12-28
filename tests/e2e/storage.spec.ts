import { expect, test } from '@playwright/test'
import { storageScript } from '../../tools/android-files.ts'

test('IndexedDB does everything a storage must', async ({ page }) => {
  await page.goto('unsupported.html')
  expect(await page.evaluate(await storageScript())).toEqual([])
})
