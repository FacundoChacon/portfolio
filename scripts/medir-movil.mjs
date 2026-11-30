/* global window, document, requestAnimationFrame, sessionStorage, innerHeight */
/**
 * Medición reproducible de rendimiento móvil y de la barra (change `pulido-movil`).
 *
 * Manual: `npm run build && npm run medir:movil [-- --barra] [-- --metricas=cls412,lcp4gMs]`.
 * No forma parte de `npm run ci` (necesita Chromium de Playwright). Levanta `vite preview` sobre
 * `dist/`, mide con el perfil Pixel 7, CPU 4x y (donde se indica) red 4G lenta, imprime una tabla
 * y sale con código distinto de 0 si algún presupuesto no se cumple.
 */
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { chromium, devices } from 'playwright'

import { evaluarPresupuestos, msOcupadoPorSegundo } from './lib/medir-movil.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const args = process.argv.slice(2)
const SOLO_BARRA = args.includes('--barra')
const FILTRO = (args.find((a) => a.startsWith('--metricas=')) ?? '').slice('--metricas='.length).split(',').filter(Boolean)

/** Línea base de design.md (2026-11-30), de la que se derivan los presupuestos relativos. */
const BASE = { lcpSinRedMs: 452, commitMs: 479, drawQuadMs: 520 }
const PRESUPUESTOS = {
  barraDesbordes: { max: 0 },
  cls412: { max: 0.01 },
  cls412Red: { max: 0.01 },
  cls360SinCompuerta: { max: 0.01 },
  lcpSinRedMs: { max: Math.round(BASE.lcpSinRedMs * 1.1) },
  lcp4gMs: { max: 1900 },
  imagenesKB: { max: 70 },
  hiloPanelMsPorS: { max: 250 },
  // −25 %: ocultar el canvas por completo llega a −60 %, pero con el líquido visible y en pausa el piso medido es ~−30 % (design.md, D5).
  commitMs: { max: Math.round(BASE.commitMs * 0.75) },
  drawQuadMs: { max: Math.round(BASE.drawQuadMs * 0.6) },
}

const RED_4G_LENTA = { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }
const GATE_KEY = 'facucode.compuerta'

function puertoLibre() {
  return new Promise((resolve, reject) => {
    const srv = createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address()
      srv.close(() => resolve(port))
    })
  })
}

async function levantarPreview() {
  const port = await puertoLibre()
  const proc = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], {
    cwd: root,
    stdio: 'ignore',
  })
  const url = `http://127.0.0.1:${port}/`
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).ok) return { url, proc }
    } catch {
      /* todavía no escucha */
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  proc.kill()
  throw new Error('vite preview no respondió (¿corriste npm run build?)')
}

const OBSERVADORES = () => {
  window.__ls = 0
  window.__lcp = 0
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) window.__ls += e.value
  }).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__lcp = Math.round(e.startTime)
  }).observe({ type: 'largest-contentful-paint', buffered: true })
}

/** Carga de la home con CPU 4x: CLS, LCP y bytes de imágenes. */
async function medirCarga(browser, url, { perfil, red, sinCompuerta }) {
  const ctx = await browser.newContext(perfil)
  if (sinCompuerta) await ctx.addInitScript(([k]) => sessionStorage.setItem(k, 'vista'), [GATE_KEY])
  await ctx.addInitScript(OBSERVADORES)
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await cdp.send('Network.enable')
  if (red) await cdp.send('Network.emulateNetworkConditions', RED_4G_LENTA)
  const filas = {}
  cdp.on('Network.responseReceived', (e) => (filas[e.requestId] = { ...filas[e.requestId], type: e.type }))
  cdp.on('Network.loadingFinished', (e) => (filas[e.requestId] = { ...filas[e.requestId], b: e.encodedDataLength }))
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForTimeout(5000)
  const r = await page.evaluate(() => ({ cls: +window.__ls.toFixed(4), lcp: window.__lcp }))
  const imagenesKB = Math.round(Object.values(filas).filter((f) => f.type === 'Image').reduce((s, f) => s + (f.b || 0), 0) / 1024)
  await ctx.close()
  return { ...r, imagenesKB }
}

function mapaHilos(eventos) {
  const hilos = {}
  for (const e of eventos) if (e.name === 'thread_name') hilos[`${e.pid}:${e.tid}`] = e.args.name
  return hilos
}

/** Duraciones (µs) de los eventos de una traza que cumplen el filtro. */
function duraciones(eventos, hilos, { hilo, nombre }) {
  return eventos
    .filter((e) => e.ph === 'X' && e.dur && e.name === nombre && (!hilo || hilos[`${e.pid}:${e.tid}`] === hilo))
    .map((e) => e.dur)
}

async function paginaMovil(browser, url) {
  const ctx = await browser.newContext(devices['Pixel 7'])
  await ctx.addInitScript(([k]) => sessionStorage.setItem(k, 'vista'), [GATE_KEY])
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  return { ctx, page }
}

/** Hilo principal ocupado (ms/s) con el panel de proyectos a la vista y en reposo. */
async function medirHiloPanel(browser, url) {
  const { ctx, page } = await paginaMovil(browser, url)
  await page.evaluate(() => document.getElementById('proyectos').scrollIntoView())
  await page.waitForTimeout(800)
  await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] })
  await page.waitForTimeout(5000)
  const eventos = JSON.parse((await browser.stopTracing()).toString()).traceEvents
  const valor = msOcupadoPorSegundo(duraciones(eventos, mapaHilos(eventos), { hilo: 'CrRendererMain', nombre: 'RunTask' }), 5)
  await ctx.close()
  return valor
}

/** `Commit` del hilo principal y `DoDrawQuad` del compositor durante un scroll de ida y vuelta. */
async function medirScroll(browser, url) {
  const { ctx, page } = await paginaMovil(browser, url)
  await page.waitForTimeout(500)
  await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'cc', 'gpu', 'viz'] })
  await page.evaluate(async () => {
    const max = document.documentElement.scrollHeight - innerHeight
    const raf = () => new Promise((r) => requestAnimationFrame(r))
    for (let y = 0; y <= max; y += 30) {
      window.scrollTo(0, y)
      await raf()
    }
    for (let y = max; y >= 0; y -= 30) {
      window.scrollTo(0, y)
      await raf()
    }
  })
  const eventos = JSON.parse((await browser.stopTracing()).toString()).traceEvents
  const hilos = mapaHilos(eventos)
  const suma = (d) => d.reduce((s, x) => s + x, 0) / 1000
  const commitMs = suma(duraciones(eventos, hilos, { hilo: 'CrRendererMain', nombre: 'Commit' }))
  const drawQuadMs = suma(duraciones(eventos, hilos, { nombre: 'SoftwareRenderer::DoDrawQuad' }))
  await ctx.close()
  return { commitMs, drawQuadMs }
}

/** Barrido de la barra de 320 a 1440 px: lista los anchos con desborde, con 5 y con 6 enlaces. */
async function medirBarra(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 800 } })
  await ctx.addInitScript(([k]) => sessionStorage.setItem(k, 'vista'), [GATE_KEY])
  const page = await ctx.newPage()
  await page.goto(url, { waitUntil: 'networkidle' })
  const anchos = []
  for (let w = 320; w <= 1440; w += 8) anchos.push(w)
  anchos.push(359, 360, 767, 768, 1279, 1280)
  const barrer = async () => {
    const malos = []
    for (const w of anchos) {
      await page.setViewportSize({ width: w, height: 800 })
      const mal = await page.evaluate(() => {
        const nav = document.querySelector('nav[aria-label="Principal"]')
        if (nav.scrollWidth > nav.clientWidth) return true
        const limite = document.documentElement.clientWidth + 0.5
        return [...nav.querySelectorAll('*')].some((el) => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.right > limite
        })
      })
      if (mal) malos.push(w)
    }
    return malos
  }
  const enlaces = await page.evaluate(() => document.querySelector('nav[aria-label="Principal"] ul').children.length)
  const resultados = [{ enlaces, malos: await barrer() }]
  if (enlaces < 6) {
    await page.evaluate(() => {
      const ul = document.querySelector('nav[aria-label="Principal"] ul')
      const li = ul.children[3].cloneNode(true)
      li.querySelector('a').lastChild.textContent = 'Testimonios'
      ul.insertBefore(li, ul.children[4])
    })
    resultados.push({ enlaces: 6, malos: await barrer() })
  }
  await ctx.close()
  return resultados
}

const { url, proc } = await levantarPreview()
let browser
const medidas = {}
try {
  browser = await chromium.launch()
  const barra = await medirBarra(browser, url)
  for (const { enlaces, malos } of barra) {
    console.log(`barra con ${enlaces} enlaces: ${malos.length ? `desborda en ${malos.join(', ')} px` : 'sin desbordes de 320 a 1440 px'}`)
  }
  medidas.barraDesbordes = barra.reduce((s, b) => s + b.malos.length, 0)
  if (!SOLO_BARRA) {
    const pixel = devices['Pixel 7']
    const sinRed = await medirCarga(browser, url, { perfil: pixel })
    const conRed = await medirCarga(browser, url, { perfil: pixel, red: true })
    const a360 = await medirCarga(browser, url, { perfil: { ...pixel, viewport: { width: 360, height: 800 } }, sinCompuerta: true })
    Object.assign(medidas, {
      cls412: sinRed.cls,
      cls412Red: conRed.cls,
      cls360SinCompuerta: a360.cls,
      lcpSinRedMs: sinRed.lcp,
      lcp4gMs: conRed.lcp,
      imagenesKB: conRed.imagenesKB,
      hiloPanelMsPorS: Math.round(await medirHiloPanel(browser, url)),
    })
    const scroll = await medirScroll(browser, url)
    medidas.commitMs = Math.round(scroll.commitMs)
    medidas.drawQuadMs = Math.round(scroll.drawQuadMs)
  }
} finally {
  await browser?.close()
  proc.kill()
}

const presupuestos = Object.fromEntries(
  Object.entries(PRESUPUESTOS).filter(([k]) => {
    if (SOLO_BARRA) return k === 'barraDesbordes'
    return FILTRO.length === 0 || FILTRO.includes(k)
  }),
)
console.table(Object.fromEntries(Object.entries(medidas).map(([k, v]) => [k, { medido: v, presupuesto: presupuestos[k]?.max ?? '-' }])))
const violaciones = evaluarPresupuestos({ medidas, presupuestos })
for (const v of violaciones) console.error(`PRESUPUESTO VIOLADO: ${v.metrica} = ${v.valor} (${v.tipo} ${v.umbral})`)
process.exit(violaciones.length ? 1 : 0)
