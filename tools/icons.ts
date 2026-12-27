/** Draws the app icons into public/ and the Android project. Usage: node tools/icons.ts */
import { join } from 'node:path'
import { chromium } from '@playwright/test'

type Layer = 'all' | 'background' | 'foreground'
const art = (radius: number, scale: number, layer: Layer) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#1c7fd0"/><stop offset=".62" stop-color="#8fdcf7"/><stop offset="1" stop-color="#e9fbff"/></linearGradient>
    <linearGradient id="hill" x2="0" y2="1"><stop stop-color="#a4e052"/><stop offset="1" stop-color="#2f8a1c"/></linearGradient>
    <linearGradient id="leaf" x2="1" y2="1"><stop stop-color="#e3ffa6"/><stop offset=".5" stop-color="#74cb33"/><stop offset="1" stop-color="#2c7f16"/></linearGradient>
    <radialGradient id="orb" cx=".5" cy="1" r="1"><stop stop-color="#b9fbff"/><stop offset=".45" stop-color="#2fc0e4"/><stop offset="1" stop-color="#0a5c92"/></radialGradient>
    <linearGradient id="shine" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".92"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient>
    <clipPath id="frame"><rect width="512" height="512" rx="${radius}"/></clipPath>
  </defs>
  <g clip-path="url(#frame)">
    ${layer === 'foreground' ? '' : '<rect width="512" height="512" fill="url(#sky)"/><path d="M0 400Q150 300 300 372T512 350V512H0Z" fill="url(#hill)"/>'}
    <g display="${layer === 'background' ? 'none' : 'inline'}" transform="translate(256 256) scale(${scale}) translate(-256 -256)">
      <ellipse cx="256" cy="452" rx="130" ry="18" fill="#0b4a1c" opacity=".35"/>
      <circle cx="256" cy="256" r="186" fill="url(#orb)" stroke="#07527f" stroke-width="5"/>
      <circle cx="256" cy="256" r="180" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="5"/>
      <path d="M256 396C252 330 254 290 262 244" stroke="#f4ffe2" stroke-width="17" stroke-linecap="round" fill="none"/>
      <path d="M258 318C168 322 126 270 124 196C206 196 258 236 258 318Z" fill="url(#leaf)" stroke="#256b13" stroke-width="4"/>
      <path d="M262 268C262 180 312 134 396 134C396 218 350 268 262 268Z" fill="url(#leaf)" stroke="#256b13" stroke-width="4"/>
      <ellipse cx="256" cy="162" rx="140" ry="84" fill="url(#shine)"/>
    </g>
  </g>
</svg>`

const android = '../android/app/src/main/res/mipmap-xxxhdpi/ic_launcher'
const icons: [path: string, size: number, radius: number, scale: number, layer: Layer][] = [
  ['../public/icon-192', 192, 112, 1, 'all'],
  ['../public/icon-512', 512, 112, 1, 'all'],
  ['../public/icon-maskable-512', 512, 0, 0.8, 'all'],
  ['../public/icon-180', 180, 0, 0.95, 'all'],
  [`${android}_background`, 432, 0, 1, 'background'],
  [`${android}_foreground`, 432, 0, 0.82, 'foreground'],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [path, size, radius, scale, layer] of icons) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${art(radius, scale, layer)}`)
  await page.screenshot({ path: join(import.meta.dirname, `${path}.png`), omitBackground: true })
}
await browser.close()
