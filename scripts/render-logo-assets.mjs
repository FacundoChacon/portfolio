/**
 * Genera los íconos del sitio desde la definición única del monograma "FC" (`src/data/monograma.js`):
 * `public/favicon.svg`, `public/favicon.ico` (16, 32 y 48 px), `public/icon-192.png` (192x192) y
 * `public/apple-touch-icon.png` (180x180); después reescribe los `?v=` de `index.html` con el hash
 * de cada archivo (invalida las cachés de navegadores y buscadores).
 *
 * Manual: `npm run logo:assets`. No forma parte de `npm run ci` ni del build de Vercel; los
 * archivos se versionan. Requiere Chromium de Playwright (`npx playwright install chromium`).
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

import { icoDesdePngs } from './lib/ico.mjs'
import { actualizarIconosHtml, faviconSvg, touchIconSvg } from './lib/logo-assets.mjs'
import { readPngInfo } from './lib/og-image.mjs'

const root = new URL('../', import.meta.url)
const ruta = (relativa) => fileURLToPath(new URL(relativa, root))
const TAMAÑOS_ICO = [16, 32, 48]
const TAMAÑO_192 = 192
const TAMAÑO_TACTIL = 180

mkdirSync(ruta('public/'), { recursive: true })
writeFileSync(ruta('public/favicon.svg'), faviconSvg())
console.log('favicon.svg escrito')

let browser
try {
  browser = await chromium.launch()
} catch (error) {
  console.error(`No se pudo abrir Chromium: ${error.message.split('\n')[0]}`)
  console.error('Instalalo una vez con: npx playwright install chromium')
  process.exit(1)
}

/** PNG cuadrado de `lado` px del SVG dado; con `transparente` conserva el alfa de las esquinas redondeadas. */
async function renderPng(svg, lado, { transparente }) {
  const page = await browser.newPage({ viewport: { width: lado, height: lado }, deviceScaleFactor: 1 })
  try {
    const conMedidas = svg.replace('<svg ', `<svg width="${lado}" height="${lado}" `)
    await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${conMedidas}</body></html>`)
    const png = await page.screenshot({ type: 'png', omitBackground: transparente, clip: { x: 0, y: 0, width: lado, height: lado } })
    const info = readPngInfo(png)
    if (info.width !== lado || info.height !== lado) throw new Error(`Dimensiones inesperadas: ${info.width}x${info.height}`)
    return png
  } finally {
    await page.close()
  }
}

try {
  const imagenesIco = []
  for (const tamaño of TAMAÑOS_ICO) imagenesIco.push({ tamaño, png: await renderPng(faviconSvg(), tamaño, { transparente: true }) })
  const ico = icoDesdePngs(imagenesIco)
  writeFileSync(ruta('public/favicon.ico'), ico)
  console.log(`favicon.ico ${TAMAÑOS_ICO.join('/')} px, ${ico.length} bytes`)

  const icon192 = await renderPng(faviconSvg(), TAMAÑO_192, { transparente: true })
  writeFileSync(ruta('public/icon-192.png'), icon192)
  console.log(`icon-192.png ${TAMAÑO_192}x${TAMAÑO_192}, ${icon192.length} bytes`)

  const touch = await renderPng(touchIconSvg(), TAMAÑO_TACTIL, { transparente: false })
  writeFileSync(ruta('public/apple-touch-icon.png'), touch)
  console.log(`apple-touch-icon.png ${TAMAÑO_TACTIL}x${TAMAÑO_TACTIL}, ${touch.length} bytes`)

  // El SVG es texto: se hashea con LF (igual que `scripts/iconos.test.mjs`) aunque `core.autocrlf` lo deje con CRLF.
  const bytesDe = (archivo) => {
    const crudo = readFileSync(ruta(`public/${archivo}`))
    return archivo.endsWith('.svg') ? Buffer.from(crudo.toString('utf8').replaceAll(String.fromCharCode(13, 10), String.fromCharCode(10))) : crudo
  }
  const hash8 = (archivo) => createHash('sha256').update(bytesDe(archivo)).digest('hex').slice(0, 8)
  const hashes = Object.fromEntries(['favicon.svg', 'icon-192.png', 'apple-touch-icon.png'].map((a) => [a, hash8(a)]))
  const html = readFileSync(ruta('index.html'), 'utf8')
  const nuevo = actualizarIconosHtml(html, hashes)
  if (nuevo !== html) writeFileSync(ruta('index.html'), nuevo)
  console.log(`index.html: ${Object.entries(hashes).map(([a, h]) => `${a}?v=${h}`).join(', ')}`)
} catch (error) {
  console.error(`logo:assets falló: ${error.message}`)
  process.exitCode = 1
} finally {
  await browser.close()
}
