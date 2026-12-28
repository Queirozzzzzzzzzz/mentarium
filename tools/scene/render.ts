/**
 * Renders the landscape to static images in src/assets/scene, or with `--world` the world that grows with the student to src/assets/world.
 * Usage: node tools/scene/render.ts [--world] [--draft] [--only day-wide,...] [--out dir]
 * Uses an installed Chrome with Vulkan (the Direct3D shader compiler takes
 * minutes on this shader), and small tiles so the GPU stays responsive.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { plots, regions, sheet, worldStages, worldView } from './world.ts'

const args = process.argv.slice(2)
const option = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const draft = args.includes('--draft')
const only = option('--only')?.split(',')
const world = args.includes('--world')
const out = option('--out') ?? join(import.meta.dirname, '../../src/assets', world ? 'world' : 'scene')

const views = {
  wide: { width: 1920, height: 1080, fov: 1.75, cam: [0, 4.3, -6], aim: [0, 5.6, 30] },
  tall: { width: 900, height: 1600, fov: 1.75, cam: [0, 4.3, -6], aim: [1.5, 5.1, 30] },
} as const

const shader = readFileSync(join(import.meta.dirname, 'scene.glsl'), 'utf8')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
page.on('console', (message) => console.log(' ', message.text()))

const times = ['day', 'night'] as const
const jobs = world
  ? times.flatMap((time) => Array.from({ length: worldStages }, (_, stage) => ({ name: `${time}-${stage + 1}`, time, ...worldView, stage })).flatMap((job) => [job, ...(job.stage > 0 ? [{ ...job, name: `${job.name}-regions`, sheet, boxes: Object.values(regions) }] : [])]))
  : Object.entries(views).flatMap(([name, view]) => times.map((time) => ({ name: `${time}-${name}`, time, ...view })))
if (world) writeFileSync(join(out, 'regions.json'), JSON.stringify(regions, null, 2) + '\n')
for (const { name, time, ...view } of jobs) {
  if (only && !only.includes(name)) continue
  const started = Date.now()
  const images = await page.evaluate(renderInBrowser, { shader, plots: Object.values(plots).map(([x, z, building], i) => [x, z, building, i * 1.7]), ...view, night: time === 'night' ? 1 : 0, scale: draft ? 0.5 : 1, samples: draft ? 1 : 2 })
  for (const [layer, data] of Object.entries(images)) writeFileSync(join(out, `${name}${world ? '' : `-${layer}`}.webp`), Buffer.from(data.split(',')[1]!, 'base64'))
  console.log(name, `${((Date.now() - started) / 1000).toFixed(1)}s`)
}
await browser.close()

interface Job { shader: string; width: number; height: number; fov: number; cam: readonly number[]; aim: readonly number[]; night: number; scale: number; samples: number; plots: number[][]; /** Only for the world. */ stage?: number; /** Draws each region alone, side by side. */ boxes?: { left: number; top: number; wide: number; high: number; at: readonly [number, number] }[]; sheet?: number }

async function renderInBrowser(job: Job): Promise<Record<string, string>> {
  const width = Math.round(job.width * job.scale)
  const height = Math.round(job.height * job.scale)
  const full = { w: width * job.samples, h: height * job.samples }
  const tile = 160
  const gl = Object.assign(document.createElement('canvas'), { width: tile, height: tile }).getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true })!
  const compile = (type: number, source: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader error')
    return s
  }
  const setUp = (source: string) => {
  const program = gl.createProgram()
  gl.attachShader(program, compile(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'))
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, source))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link error')
  gl.useProgram(program)
  const u = (n: string) => gl.getUniformLocation(program, n)
  gl.uniform2f(u('uRes'), full.w, full.h)
  gl.uniform1f(u('uFov'), job.width > job.height ? job.fov : job.fov * 1.15)
  gl.uniform3fv(u('uCam'), [...job.cam])
  gl.uniform3fv(u('uAim'), [...job.aim])
  gl.uniform1f(u('uNight'), job.night)
  if (job.stage !== undefined) { gl.uniform1f(u('uStage'), job.stage); gl.uniform4fv(u('uPlots'), job.plots.flat()); gl.uniform1i(u('uOnly'), -1) }
  return { offset: u('uOffset'), only: u('uOnly') }
  }

  const canvas = (w: number, h: number) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    return { c, ctx }
  }
  if (job.boxes) {
    const { offset, only } = setUp(job.shader.replace('es\n', 'es\n#define LAND_PASS\n#define WORLD\n')), all = canvas(width, Math.round(job.sheet! * job.scale)), size = job.scale * job.samples
    for (const [i, { left, top, wide, high, at }] of job.boxes.entries()) {
      gl.uniform1i(only, i)
      const big = canvas(wide * size, high * size)
      for (let y = 0; y < high * size; y += tile) for (let x = 0; x < wide * size; x += tile) {
        gl.uniform2f(offset, left * size + x, full.h - top * size - y - tile)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        big.ctx.drawImage(gl.canvas as HTMLCanvasElement, x, y)
      }
      all.ctx.drawImage(big.c, at[0] * job.scale, at[1] * job.scale, wide * job.scale, high * job.scale)
      await new Promise((r) => setTimeout(r, 0))
    }
    return { all: all.c.toDataURL('image/webp', 0.82) }
  }
  const layers: HTMLCanvasElement[] = []
  for (const pass of ['SKY_PASS', 'LAND_PASS']) {
    const { offset } = setUp(job.shader.replace('es\n', `es\n#define ${pass}\n${job.stage === undefined ? '' : '#define WORLD\n'}`))
    const big = canvas(full.w, full.h)
    const started = performance.now()
    for (let y = 0; y < full.h; y += tile) {
      for (let x = 0; x < full.w; x += tile) {
        gl.uniform2f(offset, x, y)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        big.ctx.drawImage(gl.canvas as HTMLCanvasElement, x, full.h - y - tile)
      }
      await new Promise((r) => setTimeout(r, 0))
    }
    console.log(`${pass}: ${Math.round(performance.now() - started)}ms`)
    const small = canvas(width, height)
    small.ctx.drawImage(big.c, 0, 0, width, height)
    layers.push(small.c)
  }
  if (job.stage !== undefined) {
    const whole = canvas(width, height)
    for (const layer of layers) whole.ctx.drawImage(layer, 0, 0)
    return { all: whole.c.toDataURL('image/webp', 0.82) }
  }
  // A tiny composite, blurred by upscaling, is the glass background.
  const blur = canvas(Math.round(width / 20), Math.round(height / 20))
  for (const layer of layers) blur.ctx.drawImage(layer, 0, 0, blur.c.width, blur.c.height)
  const soft = canvas(blur.c.width, blur.c.height)
  soft.ctx.filter = 'blur(1.6px)'
  soft.ctx.drawImage(blur.c, -2, -2, blur.c.width + 4, blur.c.height + 4)
  return {
    sky: layers[0]!.toDataURL('image/webp', 0.86),
    land: layers[1]!.toDataURL('image/webp', 0.84),
    glass: soft.c.toDataURL('image/webp', 0.9),
  }
}
