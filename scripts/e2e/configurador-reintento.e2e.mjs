/* global sessionStorage */
/**
 * E2E del "Reintentar" del configurador (/configurador) en Chromium real.
 *
 * Manual: `npm run test:e2e` (compila a una carpeta temporal con un webhook FALSO, levanta
 * `vite preview` y corre estos casos con node --test). No forma parte de `npm test` ni de
 * `npm run ci`: necesita el Chromium de Playwright (`npx playwright install chromium`).
 *
 * El webhook se intercepta con `route()`: ningún request llega al Apps Script real.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { chromium } from 'playwright'

import { levantarPreview, root } from '../lib/preview.mjs'

const WEBHOOK_FALSO = 'https://script.google.com/macros/s/TEST/exec'
const GATE_KEY = 'facucode.compuerta'
const CORS = { 'access-control-allow-origin': '*' }
const DATOS = { name: 'Ana Prueba', email: 'ana.prueba@example.com' }

let outDir
let preview
let browser

before(async () => {
  outDir = mkdtempSync(join(tmpdir(), 'portfolio-e2e-'))
  // Las variables del proceso pisan a `.env.local`: el build nunca usa el webhook real.
  const build = spawnSync(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'warn'],
    { cwd: root, stdio: 'inherit', env: { ...process.env, VITE_WEBHOOK_URL: WEBHOOK_FALSO } },
  )
  assert.equal(build.status, 0, 'vite build falló')
  try {
    preview = await levantarPreview({ outDir })
    browser = await chromium.launch()
  } catch (error) {
    preview?.proc.kill()
    throw error
  }
})

after(async () => {
  await browser?.close()
  preview?.proc.kill()
  if (outDir) rmSync(outDir, { recursive: true, force: true })
})

const pausa = (ms) => new Promise((r) => setTimeout(r, ms))

/** Abre /configurador con el webhook interceptado. `responder(route, n)` decide cada respuesta. */
async function abrir(responder) {
  const ctx = await browser.newContext()
  await ctx.addInitScript(([k]) => sessionStorage.setItem(k, 'vista'), [GATE_KEY])
  const posts = []
  const externos = []
  // Todo lo que no sea el preview local se intercepta: nada sale a internet.
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async (route) => {
    const req = route.request()
    if (req.url() === WEBHOOK_FALSO && req.method() === 'POST') {
      posts.push(JSON.parse(req.postData()))
      return responder(route, posts.length)
    }
    externos.push(`${req.method()} ${req.url()}`)
    return route.abort()
  })
  const page = await ctx.newPage()
  await page.goto(`${preview.url}configurador`, { waitUntil: 'networkidle' })
  return { ctx, page, posts, externos }
}

const ok = (route) => route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{"ok":true}' })
const falla = (route) => route.fulfill({ status: 500, headers: CORS, contentType: 'text/plain', body: 'boom' })

/** Recorre el wizard con datos válidos hasta pulsar "Enviar solicitud". El honeypot no se toca. */
async function enviarFormulario(page) {
  await page.getByRole('button', { name: /Landing Page/ }).click()
  await page.getByRole('button', { name: /Continuar/ }).click()
  await page.getByRole('button', { name: /Continuar/ }).click()
  await page.locator('#name').fill(DATOS.name)
  await page.locator('#email').fill(DATOS.email)
  assert.equal(await page.locator('#website').inputValue(), '', 'el honeypot debe quedar vacío')
  await page.getByRole('button', { name: /Continuar/ }).click()
  await page.getByRole('button', { name: 'Enviar solicitud' }).click()
}

async function esperarPosts(posts, n, ms = 5000) {
  const limite = Date.now() + ms
  while (posts.length < n && Date.now() < limite) await pausa(25)
  assert.ok(posts.length >= n, `se esperaban ${n} POST y llegaron ${posts.length}`)
}

const errorVisible = (page) => page.getByRole('heading', { name: 'No se pudo enviar' }).waitFor({ timeout: 5000 })
const exitoVisible = (page) => page.getByText('Transmisión OK').waitFor({ timeout: 5000 })

/** Corre un caso y cierra el contexto aunque falle. */
async function caso(responder, fn) {
  const sesion = await abrir(responder)
  try {
    await fn(sesion)
    assert.deepEqual(sesion.externos, [], 'hubo requests externos no interceptados')
  } finally {
    await sesion.ctx.close()
  }
}

describe('configurador: Reintentar (E2E)', () => {
  it('1. el primer POST falla: muestra el error y conserva los datos', async () => {
    await caso(falla, async ({ page, posts }) => {
      await enviarFormulario(page)
      await errorVisible(page)
      assert.equal(posts.length, 1)
      assert.equal(posts[0].payload.contact.name, DATOS.name)

      await page.getByRole('button', { name: 'Revisar mis datos' }).click()
      await page.getByRole('button', { name: 'Enviar solicitud' }).waitFor({ timeout: 5000 })
      assert.ok(await page.getByText(DATOS.name).first().isVisible(), 'el nombre se perdió')
      assert.ok(await page.getByText(DATOS.email).first().isVisible(), 'el email se perdió')
    })
  })

  it('2. Reintentar manda un 2.º POST con los mismos datos y llega al éxito', async () => {
    await caso((route, n) => (n === 1 ? falla(route) : ok(route)), async ({ page, posts }) => {
      await enviarFormulario(page)
      await errorVisible(page)
      assert.equal(posts.length, 1)

      await page.getByRole('button', { name: 'Reintentar' }).click()
      await exitoVisible(page)

      assert.equal(posts.length, 2)
      for (const { payload } of posts) {
        assert.equal(payload.contact.name, DATOS.name)
        assert.equal(payload.contact.email, DATOS.email)
      }
      assert.deepEqual(posts[1].payload.contact, posts[0].payload.contact)
    })
  })

  it('3. doble activación con el envío pendiente: un solo POST extra', async () => {
    // El 2.º POST queda pendiente 800 ms mientras se activa dos veces el botón.
    const respuestas = (route, n) => (n === 1 ? falla(route) : pausa(800).then(() => ok(route)))
    await caso(respuestas, async ({ page, posts }) => {
      await enviarFormulario(page)
      await errorVisible(page)

      // Dos activaciones en el mismo tick, antes de que React re-renderice.
      await page.getByRole('button', { name: 'Reintentar' }).evaluate((b) => {
        b.click()
        b.click()
      })
      await esperarPosts(posts, 2)
      await pausa(400) // el handler sigue pendiente: un 3.º POST ya habría llegado
      assert.equal(posts.length, 2)

      await exitoVisible(page)
      assert.equal(posts.length, 2)
    })
  })

  it('4. tras el éxito el envío no se puede disparar de nuevo', async () => {
    await caso((route, n) => (n === 1 ? falla(route) : ok(route)), async ({ page, posts }) => {
      await enviarFormulario(page)
      await errorVisible(page)
      await page.getByRole('button', { name: 'Reintentar' }).click()
      await exitoVisible(page)
      assert.equal(posts.length, 2)

      assert.equal(await page.getByRole('button', { name: 'Reintentar' }).count(), 0)
      assert.equal(await page.getByRole('button', { name: 'Enviar solicitud' }).count(), 0)
      await page.keyboard.press('Enter')
      await pausa(500)
      assert.equal(posts.length, 2)
    })
  })
})
