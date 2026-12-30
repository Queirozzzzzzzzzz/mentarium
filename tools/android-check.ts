/**
 * Installs the APK on the connected Android device or emulator, turns on airplane mode and uses the app.
 * Usage: node tools/android-check.ts <apk> <output folder> [folder of tools/android-files.ts]. Needs `adb`. Erases the app's data on that device.
 * It runs without `npm ci`, so it imports only files that need no package.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import type { StudyEvent } from '../src/core/events.ts'
import type { Locale } from '../src/i18n/index.ts'
import type { ContentIndex } from '../src/knowledge/content.ts'
import { readProfileFile } from '../src/persistence/backup.ts'
import { isStudyEvent } from '../src/core/events.ts'
import { entryFor } from '../tests/shared/answers.ts'
import { addEvents, readEvents, sessionAt } from '../tests/shared/sessions.ts'
import type { Timing } from './simulation/benchmark.ts'

const [apk, out, files] = process.argv.slice(2)
if (!apk || !out) throw new Error('Usage: node tools/android-check.ts <apk> <output folder>')
mkdirSync(out, { recursive: true })

const id = 'io.github.queirozzzzzzzzzz.mentarium'
const adb = (...args: string[]) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 1e8 })
const shell = (command: string) => adb('shell', command)
const attempt = (command: string) => { try { return shell(command) } catch { return '' } }
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const report: string[] = []
let failures = 0
const note = (text: string) => { report.push(text); console.log(text) }
const check = (name: string, passed: boolean, detail: unknown = '') => {
  if (!passed) { failures++; try { screenshot(`failure-${failures}`) } catch { /* The report matters more. */ } }
  note(`${passed ? 'ok  ' : 'FAIL'} ${name}${passed || detail === '' ? '' : `: ${JSON.stringify(detail)}`}`)
}
async function until<T>(read: () => T | Promise<T>, good: (value: T) => boolean, ms = 15_000): Promise<T> {
  const end = Date.now() + ms
  for (;;) {
    const value = await read()
    if (good(value) || Date.now() > end) return value
    await sleep(250)
  }
}
const screenshot = (name: string) => writeFileSync(`${out}/${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }))
const start = () => Number(/TotalTime: (\d+)/.exec(shell(`am start -W -n ${id}/.MainActivity`))?.[1])
const pid = () => attempt(`pidof ${id}`).trim()
/** Android's own tool is sometimes killed on slow emulators, so callers retry. */
const viewTree = () => { attempt('rm -f /sdcard/view.xml'); attempt('uiautomator dump /sdcard/view.xml'); return attempt('cat /sdcard/view.xml') }
const press = (key: string) => shell(`input keyevent ${key}`)
const keyboardShown = () => /mInputShown=true/.test(attempt('dumpsys input_method'))
const closeKeyboard = async () => { if (await until(keyboardShown, Boolean, 3000)) { press('KEYCODE_BACK'); await until(keyboardShown, (shown) => !shown) } }
const isInFront = () => /(topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*mentarium/.test(attempt('dumpsys activity activities'))

/** Runs JavaScript in the app's page, through the debugging port that only debug builds open. */
async function evaluate<T>(expression: string, ms = 10_000): Promise<T> {
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid()}`)
  const pages = await (await fetch('http://127.0.0.1:9333/json')).json() as { type: string; webSocketDebuggerUrl: string }[]
  const socket = new WebSocket(pages.find((page) => page.type === 'page')!.webSocketDebuggerUrl)
  try {
    return await new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The page did not answer')), ms)
      socket.onerror = () => reject(new Error('Could not talk to the page'))
      socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true, userGesture: true } }))
      socket.onmessage = ({ data }) => {
        clearTimeout(timer)
        const { result } = JSON.parse(String(data)) as { result: { result: { value: T }; exceptionDetails?: unknown } }
        if (result.exceptionDetails) reject(new Error(JSON.stringify(result.exceptionDetails)))
        else resolve(result.result.value)
      }
    })
  } finally { socket.close() }
}
const see = async (expression: string, ms?: number) => Boolean(await until(() => evaluate(expression).catch(() => false), Boolean, ms))
const buttonNamed = (names: string) => `[...document.querySelectorAll('button')].find((button) => /^(${names})$/.test(button.textContent))`
/** What the page says, to understand a failure. */
const pageText = () => evaluate<string>('document.body.innerText').catch(String)
const click = async (names: string) => { if (!await see(`!!${buttonNamed(names)}`)) throw new Error(`No button ${names} in: ${await pageText()}`); await evaluate(`${buttonNamed(names)}.click()`); await sleep(500) }
const choose = async (name: string, index: number) => { await evaluate(`document.querySelectorAll('input[name=${name}]')[${index}].click()`); await sleep(300) }
const language = async (value: string) => { await evaluate(`(() => { const select = document.querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, '${value}'); select.dispatchEvent(new Event('change', { bubbles: true })) })()`); await sleep(300) }
const root = (key: string) => evaluate<string>(`document.documentElement.dataset.${key} ?? document.documentElement.${key}`)

/** Types like a keyboard would, as far as the page can tell. */
const type = (selector: string, text: string) => evaluate(`(() => { const field = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value').set.call(field, ${JSON.stringify(text)}); field.dispatchEvent(new Event('input', { bubbles: true })) })()`)
type Shown = { id: string; stage: string; concept: string; item?: string; seed?: number }
const shown = async () => await until(() => evaluate<Shown | null>(`JSON.parse(document.querySelector('[data-activity]:has(.study__title)')?.dataset.activity ?? 'null')`).catch(() => null), Boolean, 20_000)
let index: ContentIndex | undefined
/** Does one activity completely. */
async function doOne(locale: Locale) {
  const activity = await shown()
  if (!activity) throw new Error('No activity on the screen')
  if (activity.item && activity.stage === 'activity') {
    index ??= await evaluate<ContentIndex>(`fetch('/content/index.json').then((response) => response.json())`)
    const entry = entryFor(index.concepts.find(({ id }) => id === activity.concept)!.items.find(({ id }) => id === activity.item)!, activity.seed!, locale)
    if ('option' in entry) await evaluate(`document.querySelector('input[value="${entry.option}"]').click()`)
    else if ('typed' in entry) await type('.study__field input', entry.typed[0]!)
    else {
      await type('textarea', 'Texto'); await sleep(300)
      await evaluate(`document.querySelector('.study__actions .button--primary').click()`); await sleep(300)
      await evaluate(`document.querySelectorAll('.study__rubric input').forEach((input) => input.click())`)
    }
    await sleep(300)
    await evaluate(`document.querySelector('.study__actions .button--primary').click()`)
    if (!await see(`!!document.querySelector('.feedback--right')`)) throw new Error(`No feedback for ${JSON.stringify(activity)}`)
  }
  await click('Continue|Continuar')
  return await until(() => evaluate<boolean>(`!(document.querySelector('[data-activity]')?.dataset.activity ?? '').includes(${JSON.stringify(activity.id)})`).catch(() => false), Boolean)
}
const events = () => evaluate<Record<string, StudyEvent[]>>(`(${readEvents.toString()})()`)
const eventCount = async () => Object.values(await events()).flat().length
/** Restarts the app inside a chosen activity. */
async function situation(activity: Parameters<typeof sessionAt>[0], spent: number, device: string) {
  // The clock of the device decides what "today" is.
  const [at, utcOffsetMinutes] = await evaluate<[number, number]>('[Date.now(), -new Date().getTimezoneOffset()]')
  await evaluate(`(${addEvents.toString()})(${JSON.stringify(sessionAt(activity, { at, utcOffsetMinutes, spent, device }))})`)
  shell(`am force-stop ${id}`); start()
  await click('Continue studying|Continuar estudo')
  await shown()
}
const privateFile = (command: string) => attempt(`run-as ${id} ${command}`)

/** Where the page sits on the screen, and the frames of the system bars, in physical pixels. */
async function edges() {
  const [width, height] = /(\d+)x(\d+)/.exec(shell('wm size').split('\n').filter(Boolean).at(-1)!)!.slice(1).map(Number) as [number, number]
  const view = await until(() => /class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(viewTree()), Boolean, 40_000)
  if (!view) throw new Error('Could not find the page on the screen')
  const bars = [...attempt('dumpsys window').matchAll(/type=(statusBars|navigationBars|ITYPE_STATUS_BAR|ITYPE_NAVIGATION_BAR)[^\n]*?frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\]/g)]
  const top = Math.max(0, ...bars.filter((bar) => /status/i.test(bar[1]!)).map((bar) => Number(bar[5])))
  const bottom = Math.min(height, ...bars.filter((bar) => /navigation/i.test(bar[1]!) && Number(bar[5]) > Number(bar[3])).map((bar) => Number(bar[3])))
  return { width, height, top, bottom, left: Number(view[1]), offset: Number(view[2]), scale: await evaluate<number>('devicePixelRatio') }
}

// Whatever stops the check, its report and the log are still written.
process.on('uncaughtException', (error) => { check(String(error), false); finish() })

note(`Android ${shell('getprop ro.build.version.release').trim()} (API ${shell('getprop ro.build.version.sdk').trim()})`)
const webView = /Current WebView package[^\n]*\(([^,]+), ([\d.]+)\)/.exec(shell('dumpsys webviewupdate'))
note(`WebView ${webView?.[2] ?? 'unknown'}`)
note(`APK ${(statSync(apk).size / 1e6).toFixed(2)} MB`)

attempt(`pm uninstall ${id}`)
attempt('settings put secure show_ime_with_hard_keyboard 1')
attempt('settings put system accelerometer_rotation 0')
// Android 17 images draw so slowly without a graphics card that the system closes apps that wait for a frame. Fewer pixels, with the same layout, avoid that.
if (Number.parseInt(shell('getprop ro.build.version.sdk')) >= 37) { shell('wm size 540x1200'); shell('wm density 210') }
// Slow emulators report that other apps, such as the launcher, stopped responding. Those windows would take our taps.
attempt('settings put global hide_error_dialogs 1')
attempt('am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS')
if (!attempt('cmd connectivity airplane-mode enable && echo done').includes('done')) { attempt('settings put global airplane_mode_on 1'); attempt('svc wifi disable'); attempt('svc data disable') }
await until(() => attempt('ping -c 1 -W 1 8.8.8.8'), (reply) => !reply.includes('1 received'), 20_000)
check('the device is offline', !attempt('ping -c 1 -W 1 8.8.8.8').includes('1 received'))
adb('install', '-r', apk)
const requested = /requested permissions:\n((?: {6}[^\n]+\n)*)/.exec(shell(`dumpsys package ${id}`))?.[1]?.trim().split(/\s*\n\s*/) ?? []
check('only the private permission added by AndroidX is present', requested.every((name) => name.startsWith(`${id}.`)), requested)
adb('logcat', '-c')

if (Number(webView?.[2]?.split('.')[0]) < 111) {
  start()
  const shown = await until(viewTree, (xml) => xml.includes('Android System WebView'), 45_000)
  check('an outdated WebView gets a clear message in both languages', shown.includes('Atualize o Android System WebView') && shown.includes('Update Android System WebView'))
  screenshot('outdated-webview')
} else {
  start()
  check('opens offline', await see(`!!${buttonNamed('Start studying|Começar estudo')}`, 60_000))
  check('address is https://localhost', await evaluate('location.href') === 'https://localhost/', await evaluate('location.href'))
  check('no service worker', await evaluate('navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then((list) => list.length === 0) : true'))
  check('default style is Modern', await root('style') === 'modern')

  for (const [locale, style, theme] of [['pt-BR', 0, 1], ['en-US', 0, 2], ['pt-BR', 1, 2], ['en-US', 1, 1]] as const) {
    const name = `${['modern', 'aero'][style]}-${['auto', 'light', 'dark'][theme]}-${locale}`
    await click('Settings|Configurações')
    await language(locale); await choose('style', style); await choose('theme', theme)
    screenshot(`${name}-settings`)
    await click('Close|Fechar')
    check(`${name} applies`, await root('lang') === locale && await root('style') === ['modern', 'aero'][style] && await root('theme') === ['auto', 'light', 'dark'][theme])
    await sleep(700)
    screenshot(`${name}-home`)
    if (style === 1) check(`${name} scenery loads`, await see(`[...document.querySelectorAll('.scene img')].length === 2 && [...document.querySelectorAll('.scene img')].every((image) => image.naturalWidth > 0)`))
    const edge = await edges()
    const box = await evaluate<[number, number]>(`[document.querySelector('.wordmark').getBoundingClientRect().top, document.querySelector('.home__nav').getBoundingClientRect().bottom]`)
    check(`${name} stays clear of the system bars`, edge.offset + box[0] * edge.scale >= edge.top && edge.offset + box[1] * edge.scale <= edge.bottom, { edge, box })
    await click('Start studying|Começar estudo|Continue studying|Continuar estudo')
    screenshot(`${name}-study`)
    await click('Pause|Pausar')
  }

  // A real session, chosen by the engine.
  await click('Continue studying')
  let done = 0
  for (; done < 4 && await doOne('en-US'); done++);
  check('several activities can be studied', done === 4, done)
  await click('Pause')

  // A lesson opened by choice, still offline. Its links belong to other apps, and never replace the page of this one.
  await click('Topics')
  await see(`!!document.querySelector('[data-concept="mat.funcao.quadratica"]')`)
  await evaluate(`document.querySelector('[data-concept="mat.funcao.quadratica"]').click()`)
  check('a lesson opens offline, with its drawings and formulas', await see(`document.querySelectorAll('.figure svg').length === 2 && !!document.querySelector('.katex')`), await pageText())
  screenshot('lesson')
  await evaluate(`document.querySelector('.search a').click()`); await sleep(3000)
  note(`     a search opens ${isInFront() ? 'nothing on this device, which has no app for it' : 'another app'}`)
  if (!isInFront()) start()
  check('a search leaves the lesson where it was', await see(`location.href === 'https://localhost/' && !!document.querySelector('.search a')`), await pageText())
  press('KEYCODE_BACK')
  check('back closes the lesson', await see(`!!document.querySelector('.topics')`))
  press('KEYCODE_BACK')
  await see(`!!${buttonNamed('Continue studying')}`)

  // Typing with the real on-screen keyboard.
  await situation({ concept: 'mat.porcentagem.variacao', item: 'preco-original' }, 0, 'check-1')
  const edge = await edges()
  const field = await evaluate<[number, number]>(`(() => { const box = document.querySelector('.field').getBoundingClientRect(); return [box.left + box.width / 2, box.top + box.height / 2] })()`)
  shell(`input tap ${Math.round(edge.left + field[0] * edge.scale)} ${Math.round(edge.offset + field[1] * edge.scale)}`)
  check('the keyboard opens', await until(keyboardShown, Boolean, 20_000))
  shell('input text 162')
  check('typing works', await see(`document.querySelector('.field').value === '162'`), await evaluate(`document.querySelector('.field').value`))
  await sleep(1500)
  const covered = await evaluate<[number, number]>(`[document.querySelector('.field').getBoundingClientRect().bottom, visualViewport.offsetTop + visualViewport.height]`)
  check('the keyboard does not cover the field', covered[0] <= covered[1], covered)
  note(`     visible height with keyboard ${Math.round(covered[1])}, field ends at ${Math.round(covered[0])}`)
  screenshot('keyboard')
  await closeKeyboard()
  check('back closes only the keyboard', await see(`document.querySelector('.field')?.value === '162'`))

  // Interruptions.
  press('KEYCODE_HOME'); await sleep(2500); start()
  check('leaving and returning keeps the typed answer', await see(`document.querySelector('.field')?.value === '162'`))
  for (const [rotation, name] of [[1, 'landscape'], [0, 'portrait']] as const) {
    attempt(`settings put system user_rotation ${rotation}`)
    attempt(`wm user-rotation lock ${rotation}`)
    const wide = await until(() => evaluate<boolean>('screen.width > screen.height'), (value) => value === (rotation === 1), 20_000)
    await sleep(2000)
    check(`rotating to ${name} keeps the answer and fits`, wide === (rotation === 1) && await see(`document.querySelector('.field')?.value === '162' && document.documentElement.scrollWidth <= innerWidth`), { wide })
    check(`the field is visible in ${name}`, await see(`(() => { const box = document.querySelector('.field').getBoundingClientRect(); return box.top >= 0 && box.bottom <= visualViewport.height })()`))
    screenshot(name)
  }

  // Back button.
  await closeKeyboard()
  press('KEYCODE_BACK')
  check('back pauses the session', await see(`!!${buttonNamed('Continue studying')}`))
  const typed = await eventCount()
  await click('Continue studying'); await type('.study__field input', '7/2'); await sleep(1500)
  shell(`am force-stop ${id}`); start()
  await click('Continue studying')
  check('a forced stop inside a question keeps what was typed', await see(`document.querySelector('.field')?.value === '7/2'`))
  check('and everything studied before', await eventCount() >= typed)
  await type('.study__field input', '162'); await sleep(600)
  press('KEYCODE_BACK'); await sleep(500)
  await click('Settings'); press('KEYCODE_BACK')
  check('back closes a window', await see(`!document.querySelector('dialog')`))
  check('the app is still in front', isInFront())
  const before = pid()
  press('KEYCODE_BACK')
  await until(isInFront, (front) => !front, 5000)
  check('back at home leaves the app', !isInFront())
  start()
  check('and returning resumes it', pid() === before && await see(`!!${buttonNamed('Continue studying')}`))

  // Answering, with what was typed before all the interruptions.
  await click('Continue studying')
  check('the typed answer survived everything', await see(`document.querySelector('.field')?.value === '162'`))
  await doOne('en-US')
  await click('Pause')

  // Storage.
  const kept = async () => await see(`document.documentElement.dataset.style === 'aero' && document.documentElement.lang === 'en-US' && document.documentElement.dataset.theme === 'light'`)
  press('KEYCODE_HOME'); await sleep(2000)
  shell(`am force-stop ${id}`); start()
  check('settings survive a forced stop', await kept())
  const known = await eventCount()
  adb('install', '-r', apk); start()
  check('settings and progress survive an app update', await kept() && await eventCount() === known, await pageText())

  if (files) {
    const problems = await evaluate<string[]>(readFileSync(`${files}/storage.js`, 'utf8'), 120_000)
    check('IndexedDB does everything a storage must', problems.length === 0, problems)

    // A copy from the web comes in, is studied, and goes out again.
    const copy = readFileSync(`${files}/web-copy.json`, 'utf8')
    await click('Settings')
    await evaluate(`(() => { const transfer = new DataTransfer(); transfer.items.add(new File([${JSON.stringify(copy)}], 'copy.json')); const input = document.querySelector('input[type=file]'); input.files = transfer.files; input.dispatchEvent(new Event('change', { bubbles: true })) })()`)
    await see(`!!document.querySelector('.copy__found')`)
    await evaluate(`document.querySelector('.copy__found .button--primary').click()`)
    check('a copy from the web opens', await see(`document.querySelector('.home__today')?.textContent.includes('Web student')`))
    await click('Start studying|Começar estudo|Continue studying|Continuar estudo')
    await doOne(await root('lang') as Locale)
    await click('Pause|Pausar'); await click('Settings|Configurações'); await click('Save a copy|Salvar uma cópia')
    const saved = await until(() => privateFile('sh -c "cat cache/shared/*"'), (text) => text.endsWith('}'), 20_000)
    screenshot('share')
    const before = readProfileFile('mentarium', copy, isStudyEvent), after = readProfileFile('mentarium', saved, isStudyEvent)
    if ('problem' in before || 'problem' in after) check('the copy to share is complete', false, { before: 'problem' in before, after: saved.slice(0, 200) })
    else {
      const kept = new Map(after.events.map((event) => [event.id, JSON.stringify(event)]))
      check('the copy to share has everything from the web, and what was studied here', before.events.every((event) => kept.get(event.id) === JSON.stringify(event)) && after.events.length > before.events.length && after.profile.id === before.profile.id)
    }
    await sleep(1500); press('KEYCODE_BACK')
    await until(isInFront, Boolean, 10_000)
    check('closing the share sheet returns to the app', isInFront() && await see(`!!document.querySelector('dialog')`))
    shell(`am force-stop ${id}`); start()
    check('with two students, the app asks who is studying', await see(`document.querySelectorAll('.students__one').length === 2`))
    // The first student goes on, alone.
    await evaluate(`[...document.querySelectorAll('.students__one')].find((button) => button.textContent.includes('Web student')).click()`)
    await click('Settings|Configurações'); await click('Delete this student|Excluir este estudante'); await click('Delete everything|Excluir tudo')
    await see(`document.querySelectorAll('.students__one').length === 1`)
    await evaluate(`document.querySelector('.students__one').click()`)
    check('a deleted student leaves nothing behind', Object.keys(await events()).length === 1)
  }

  // The day ends, which writes an automatic backup. Then the system loses the databases.
  await situation({ concept: 'mat.porcentagem.variacao', item: 'preco-original' }, 59.95 * 60_000, 'check-2')
  check('the session ends by itself after 60 minutes', await see(`!!${buttonNamed('Back to home')}`, 60_000))
  screenshot('summary')
  await click('Back to home')
  const all = await eventCount(), backups = privateFile('ls files/backups').split('\n').filter(Boolean)
  check('the session leaves an automatic backup', backups.length === 1, backups)
  for (const [what, prefix] of [['the database of the student', 'mentarium-profile-'], ['every database', 'mentarium-']] as const) {
    await evaluate(`indexedDB.databases().then((list) => Promise.all(list.filter(({ name }) => name.startsWith('${prefix}')).map(({ name }) => new Promise((resolve) => { indexedDB.deleteDatabase(name).onsuccess = resolve }))))`)
    shell(`am force-stop ${id}`); start()
    check(`the backup brings everything back after losing ${what}`, await see(`!!document.querySelector('.notice')`) && await eventCount() === all && await kept(), { all, now: await eventCount() })
    await click('Got it')
  }

  // Rough measurements. Emulator numbers only show large changes; see docs/ARCHITECTURE.md for the targets.
  const times: number[] = []
  for (let i = 0; i < 3; i++) { shell(`am force-stop ${id}`); await sleep(1000); times.push(start()) }
  note(`Cold start until the first frame: ${times.sort((a, b) => a - b)[1]} ms (median of 3)`)
  await kept()
  /**
   * The page is drawn in a process of the WebView, which belongs to the app but has its own name. Its memory is read from outside:
   * `dumpsys meminfo` would run inside it, where Android 14 does not allow that, and crash it.
   */
  const memory = (what: string) => {
    const page = /(\d+)\s+\S*webview\S*:sandboxed_process/.exec(attempt('ps -A -o PID,NAME'))?.[1]
    const app = shell(`dumpsys meminfo ${id}`), rollup = page ? attempt(`su 0 cat /proc/${page}/smaps_rollup`) : ''
    writeFileSync(`${out}/memory-${what.toLowerCase().replaceAll(' ', '-')}.txt`, `${app}\n${rollup}`)
    const [inApp, inPage] = [/TOTAL(?: PSS:)?\s+(\d+)/.exec(app), /^Pss:\s+(\d+)/m.exec(rollup)].map((found) => (found ? Math.round(Number(found[1]) / 1024) : undefined))
    note(`Memory in ${what}: ${inApp} MB in the app, ${inPage === undefined ? 'unknown' : `${inPage} MB`} in the page`)
  }
  const restyle = async (style: number) => { await click('Settings'); await choose('style', style); await click('Close'); shell(`am force-stop ${id}`); start(); await see(`!!${buttonNamed('World')}`); await sleep(4000) }
  await restyle(0); memory('Modern')
  await restyle(1); memory('Aero')
  await click('World')
  check('the world is drawn', await see(`!!document.querySelector('canvas[data-drawn=true]')`))
  await sleep(3000)
  memory('the world')
  screenshot('world')
  press('KEYCODE_BACK')
  check('back closes the world', await see(`!!${buttonNamed('World')}`))

  if (files) {
    const { expected, ...engine } = await evaluate<Timing & { expected: number }>(readFileSync(`${files}/benchmark.js`, 'utf8'), 240_000)
    note(`Engine with one year of study (${engine.events} events, ${engine.megabytes.toFixed(1)} MB, ${engine.concepts} concepts): choosing takes ${engine.median.toFixed(1)} ms (median), ${engine.worst.toFixed(1)} ms (worst). Reading the whole log takes ${Math.round(engine.replay)} ms`)
    check('choosing the next activity takes less than 100 ms', engine.worst < 100, engine.worst)
    check('the engine makes the same choices as on a computer', engine.fingerprint === expected, engine)
  }
}

finish()

function finish() {
  const log = adb('logcat', '-d')
  writeFileSync(`${out}/logcat.txt`, log)
  check('no crash', !new RegExp(`FATAL EXCEPTION[^]{0,300}${id}|ANR in ${id}|>>> ${id} <<<|Renderer process \\(\\d+\\) crash`).test(log))
  // Closing the share sheet is reported like an error, which the app expects.
  const lines = log.split('\n').filter((line) => /Capacitor/.test(line) && (/ E /.test(line) || /Sending plugin error/.test(line)))
  const errors = lines.filter((line, i) => / E /.test(line) && !/"pluginId":"Share".*cancel/i.test(lines[i - 1] ?? ''))
  check('no error in the app log', errors.length === 0, errors.slice(0, 5))
  note(failures ? `${failures} failed` : 'All passed')
  writeFileSync(`${out}/report.txt`, report.join('\n') + '\n')
  process.exitCode = failures ? 1 : 0
}
