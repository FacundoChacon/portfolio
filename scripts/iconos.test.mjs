/**
 * Íconos del sitio (change `pulido-movil`, spec `iconos-del-sitio`): el monograma "FC" como
 * definición vectorial única (`src/data/monograma.js`) y los archivos que se generan desde ella.
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { icoDesdePngs } from './lib/ico.mjs'
import { EVA_COLORS, EVA_LOGO_COLORS } from '../src/styles/eva-tokens.js'
import {
  COLOR_FONDO,
  COLOR_LETRAS,
  COLOR_SOMBRA,
  GRILLA,
  MONOGRAMA,
  letraC,
  letraF,
  monogramaSvg,
} from '../src/data/monograma.js'

/** Tramos `[desde, hasta]` de un polígono sobre la recta `eje = valor` (regla par-impar). */
function tramos(poligono, eje, valor) {
  const otro = eje === 'y' ? 0 : 1 // coordenada que varía a lo largo de la recta
  const fijo = 1 - otro
  const cortes = []
  for (let i = 0; i < poligono.length; i += 1) {
    const a = poligono[i]
    const b = poligono[(i + 1) % poligono.length]
    if (a[fijo] === b[fijo]) continue
    const [lo, hi] = a[fijo] < b[fijo] ? [a, b] : [b, a]
    if (valor < lo[fijo] || valor >= hi[fijo]) continue
    const t = (valor - lo[fijo]) / (hi[fijo] - lo[fijo])
    cortes.push(lo[otro] + t * (hi[otro] - lo[otro]))
  }
  cortes.sort((p, q) => p - q)
  const out = []
  for (let i = 0; i + 1 < cortes.length; i += 2) out.push([cortes[i], cortes[i + 1]])
  return out
}

const F = letraF()
const C = letraC()
const pasos = (desde, hasta, paso) => Array.from({ length: Math.floor((hasta - desde) / paso) + 1 }, (_, i) => desde + i * paso)

test('tramos: mide la corrida de un rectángulo y de una L conocida', () => {
  const rect = [[0, 0], [10, 0], [10, 4], [0, 4]]
  assert.deepEqual(tramos(rect, 'y', 2), [[0, 10]])
  assert.deepEqual(tramos(rect, 'x', 5), [[0, 4]])
  const ele = [[0, 0], [3, 0], [3, 7], [10, 7], [10, 10], [0, 10]]
  assert.deepEqual(tramos(ele, 'y', 8), [[0, 10]])
  assert.deepEqual(tramos(ele, 'y', 3), [[0, 3]])
})

test('trazo: cada trazo de la F y de la C mide al menos 1/8 de la grilla (4 de 32)', () => {
  const minimo = GRILLA / 8
  // F: tallo, barra superior y barra media
  assert.deepEqual(tramos(F, 'y', 20), [[MONOGRAMA.x0, MONOGRAMA.x0 + MONOGRAMA.trazo]])
  const alturas = [tramos(F, 'x', 12), tramos(C, 'x', 25)]
  for (const t of alturas.flat()) assert.ok(t[1] - t[0] >= minimo, `trazo horizontal de ${t[1] - t[0]}`)
  // C: tallo
  for (const [a, b] of tramos(C, 'y', 16)) assert.ok(b - a >= minimo, `tallo de la C ${b - a}`)
  assert.ok(MONOGRAMA.trazo >= minimo)
})

test('hueco: entre la F y la C hay al menos 1/16 de la grilla en cada fila', () => {
  const minimo = GRILLA / 16
  let peor = Infinity
  for (const y of pasos(MONOGRAMA.y0 + 0.125, MONOGRAMA.y0 + MONOGRAMA.alto - 0.125, 0.25)) {
    const f = tramos(F, 'y', y)
    const c = tramos(C, 'y', y)
    if (f.length === 0 || c.length === 0) continue
    peor = Math.min(peor, c[0][0] - f[f.length - 1][1])
  }
  assert.ok(peor >= minimo, `hueco mínimo ${peor}`)
  assert.ok(Number.isFinite(peor))
})

test('las letras quedan centradas en la grilla y la sombra se desplaza <= 1/16', () => {
  const xs = [...F, ...C].map((p) => p[0])
  const ys = [...F, ...C].map((p) => p[1])
  assert.equal(Math.min(...xs) + Math.max(...xs), GRILLA)
  assert.equal(Math.min(...ys) + Math.max(...ys), GRILLA)
  assert.ok(MONOGRAMA.sombra > 0 && MONOGRAMA.sombra <= GRILLA / 16)
})

test('colores: letras violeta primario, sombra naranja secundario y fondo negro, desde los tokens', () => {
  assert.equal(COLOR_LETRAS, EVA_COLORS.violet)
  assert.equal(COLOR_SOMBRA, EVA_COLORS.orange)
  assert.equal(COLOR_FONDO, EVA_COLORS.black)
  const svg = monogramaSvg()
  assert.match(svg, new RegExp(`<rect[^>]*fill="${COLOR_FONDO}"`))
  assert.match(svg, new RegExp(`<path[^>]*fill="${COLOR_SOMBRA}"`))
  assert.match(svg, new RegExp(`<path[^>]*fill="${COLOR_LETRAS}"`))
  assert.ok(svg.indexOf(COLOR_SOMBRA) < svg.indexOf(COLOR_LETRAS), 'la sombra va debajo de las letras')
})

test('monogramaSvg: solo vectores (sin text ni image ni trazos del glifo) y con el viewBox de la grilla', () => {
  for (const svg of [monogramaSvg(), monogramaSvg({ radioFondo: 0, margen: 3 })]) {
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32">/)
    assert.doesNotMatch(svg, /<text|<image|<filter|<style|stroke/i)
    for (const hex of Object.values(EVA_LOGO_COLORS)) assert.ok(!svg.toLowerCase().includes(hex.toLowerCase()), `contiene ${hex} del glifo`)
  }
})

test('monogramaSvg: radioFondo y margen cambian el rect y encogen el dibujo sin salirse del margen', () => {
  assert.match(monogramaSvg(), /<rect width="32" height="32" rx="4"/)
  const touch = monogramaSvg({ radioFondo: 0, margen: 3 })
  assert.doesNotMatch(touch, /rx=/)
  const numeros = [...touch.matchAll(/ d="([^"]+)"/g)].flatMap((m) => m[1].match(/-?\d+(?:\.\d+)?/g).map(Number))
  assert.ok(Math.min(...numeros) >= 3 - 1e-9 && Math.max(...numeros) <= 29 + 1e-9, `rango ${Math.min(...numeros)}..${Math.max(...numeros)}`)
  const sinMargen = [...monogramaSvg().matchAll(/ d="([^"]+)"/g)].flatMap((m) => m[1].match(/-?\d+(?:\.\d+)?/g).map(Number))
  assert.ok(Math.max(...sinMargen) > Math.max(...numeros))
})

// --- favicon.ico: contenedor ICO con imágenes PNG ---

/** PNG mínimo falso con IHDR de `lado` x `lado` (la función solo copia los bytes). */
function pngFalso(lado, relleno = 0) {
  const b = Buffer.alloc(33 + relleno)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0)
  b.writeUInt32BE(13, 8)
  b.write('IHDR', 12, 'ascii')
  b.writeUInt32BE(lado, 16)
  b.writeUInt32BE(lado, 20)
  return b
}

test('icoDesdePngs: cabecera 00 00 01 00, cantidad de entradas y directorio de 16 bytes por imagen', () => {
  const pngs = [
    { tamaño: 16, png: pngFalso(16, 5) },
    { tamaño: 32, png: pngFalso(32, 9) },
    { tamaño: 48, png: pngFalso(48) },
  ]
  const ico = icoDesdePngs(pngs)
  assert.deepEqual([...ico.subarray(0, 4)], [0, 0, 1, 0])
  assert.equal(ico.readUInt16LE(4), 3)
  assert.deepEqual([16, 32, 48], [0, 1, 2].map((i) => ico[6 + i * 16]))
  assert.deepEqual([16, 32, 48], [0, 1, 2].map((i) => ico[6 + i * 16 + 1]))
  assert.equal(ico.length, 6 + 3 * 16 + pngs.reduce((s, p) => s + p.png.length, 0))
})

test('icoDesdePngs: bits por píxel 32, offsets y longitudes coherentes con los PNG concatenados', () => {
  const pngs = [{ tamaño: 16, png: pngFalso(16, 7) }, { tamaño: 48, png: pngFalso(48, 2) }]
  const ico = icoDesdePngs(pngs)
  let esperado = 6 + 2 * 16
  pngs.forEach(({ png }, i) => {
    const base = 6 + i * 16
    assert.equal(ico.readUInt16LE(base + 4), 1, 'planos')
    assert.equal(ico.readUInt16LE(base + 6), 32, 'bits por píxel')
    assert.equal(ico.readUInt32LE(base + 8), png.length)
    assert.equal(ico.readUInt32LE(base + 12), esperado)
    assert.ok(ico.subarray(esperado, esperado + png.length).equals(png))
    esperado += png.length
  })
})

test('icoDesdePngs: 256 se escribe como 0 en el directorio', () => {
  const ico = icoDesdePngs([{ tamaño: 256, png: pngFalso(256) }])
  assert.equal(ico[6], 0)
  assert.equal(ico[7], 0)
})

test('icoDesdePngs: lista vacía, tamaño > 256 o PNG ausente lanzan un error que lo nombra', () => {
  assert.throws(() => icoDesdePngs([]), /al menos una imagen/)
  assert.throws(() => icoDesdePngs([{ tamaño: 257, png: pngFalso(16) }]), /257/)
  assert.throws(() => icoDesdePngs([{ tamaño: 0, png: pngFalso(16) }]), /tamaño/)
  assert.throws(() => icoDesdePngs([{ tamaño: 16, png: Buffer.alloc(0) }]), /PNG/)
})

// --- Archivos publicados en public/ ---

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { faviconSvg, touchIconSvg } from './lib/logo-assets.mjs'
import { readPngInfo } from './lib/og-image.mjs'

const ROOT = new URL('../', import.meta.url)
const leer = (ruta) => readFileSync(new URL(ruta, ROOT))
const lf = (texto) => texto.replace(/\r\n/g, '\n')

/** Errores de sincronía entre un archivo publicado y lo que genera la definición única. */
function syncErrors(ruta, actual, esperado) {
  return lf(actual) === esperado ? [] : [`${ruta} está desincronizado con src/data/monograma.js (npm run logo:assets)`]
}

test('faviconSvg y touchIconSvg salen del monograma (el táctil sin redondeo y con más margen)', () => {
  assert.equal(faviconSvg(), monogramaSvg())
  assert.equal(touchIconSvg(), monogramaSvg({ radioFondo: 0, margen: 3 }))
  assert.doesNotMatch(touchIconSvg(), /rx=/)
})

test('public/favicon.svg coincide con la definición; una copia alterada falla nombrando el archivo', () => {
  assert.deepEqual(syncErrors('public/favicon.svg', leer('public/favicon.svg').toString('utf8'), faviconSvg()), [])
  const alterado = faviconSvg().replace('fill="#9B5CF0"', 'fill="#9B5CF1"')
  assert.notEqual(alterado, faviconSvg())
  const errores = syncErrors('public/favicon.svg', alterado, faviconSvg())
  assert.equal(errores.length, 1)
  assert.ok(errores[0].startsWith('public/favicon.svg'))
  assert.deepEqual(syncErrors('public/favicon.svg', faviconSvg().replace(/\n/g, '\r\n'), faviconSvg()), [], 'CRLF se normaliza')
})

test('public/icon-192.png mide 192x192 y apple-touch-icon.png 180x180', () => {
  for (const [ruta, lado] of [['public/icon-192.png', 192], ['public/apple-touch-icon.png', 180]]) {
    const info = readPngInfo(leer(ruta))
    assert.deepEqual({ ruta, w: info.width, h: info.height }, { ruta, w: lado, h: lado })
  }
})

test('public/favicon.ico es un ICO con entradas de 16, 32 y 48 px con PNG del mismo lado', () => {
  const ico = leer('public/favicon.ico')
  assert.deepEqual([...ico.subarray(0, 4)], [0, 0, 1, 0])
  const n = ico.readUInt16LE(4)
  assert.equal(n, 3)
  const lados = []
  for (let i = 0; i < n; i += 1) {
    const base = 6 + i * 16
    const lado = ico[base]
    lados.push(lado)
    const png = ico.subarray(ico.readUInt32LE(base + 12), ico.readUInt32LE(base + 12) + ico.readUInt32LE(base + 8))
    const info = readPngInfo(png)
    assert.deepEqual({ w: info.width, h: info.height }, { w: lado, h: lado })
  }
  assert.deepEqual(lados, [16, 32, 48])
})

// --- index.html: una declaración por ícono, con ?v= del hash del archivo (design D7) ---

/** Hash del archivo; el SVG es texto y `core.autocrlf` puede dejarlo con CRLF en Windows: se normaliza a LF. */
const hash8 = (ruta) => {
  const bytes = ruta.endsWith('.svg') ? Buffer.from(lf(leer(ruta).toString('utf8'))) : leer(ruta)
  return createHash('sha256').update(bytes).digest('hex').slice(0, 8)
}

const ICONOS_HTML = [
  { nombre: 'favicon.svg', ruta: 'public/favicon.svg', patron: (v) => `<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=${v}" />` },
  { nombre: 'icon-192.png', ruta: 'public/icon-192.png', patron: (v) => `<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=${v}" />` },
  { nombre: 'apple-touch-icon.png', ruta: 'public/apple-touch-icon.png', patron: (v) => `<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${v}" />` },
]

/**
 * Errores de las declaraciones de íconos de un HTML: una sola por ícono y con el `?v=` vigente.
 * @param {string} html
 * @param {(ruta: string) => string} hashDe
 * @returns {string[]}
 */
function iconosHtmlErrors(html, hashDe) {
  const errores = []
  for (const { nombre, ruta, patron } of ICONOS_HTML) {
    const esperado = patron(hashDe(ruta))
    const ocurrencias = html.split(esperado).length - 1
    const declaraciones = (html.match(new RegExp(`<link[^>]*${nombre.replace('.', '\\.')}[^>]*>`, 'g')) ?? []).length
    if (ocurrencias !== 1 || declaraciones !== 1) errores.push(`${nombre}: falta una única declaración con ?v=${hashDe(ruta)} (hay ${declaraciones})`)
  }
  return errores
}

test('index.html declara una sola vez cada ícono con ?v= igual al hash de su archivo', () => {
  assert.deepEqual(iconosHtmlErrors(leer('index.html').toString('utf8'), hash8), [])
})

test('iconosHtmlErrors: un hash viejo falla nombrando el ícono; una declaración duplicada también', () => {
  const html = leer('index.html').toString('utf8')
  const viejo = html.replace(`favicon.svg?v=${hash8('public/favicon.svg')}`, 'favicon.svg?v=00000000')
  assert.deepEqual(iconosHtmlErrors(viejo, hash8).map((e) => e.split(':')[0]), ['favicon.svg'])
  const duplicado = html.replace('</head>', `${ICONOS_HTML[2].patron(hash8('public/apple-touch-icon.png'))}\n</head>`)
  assert.deepEqual(iconosHtmlErrors(duplicado, hash8).map((e) => e.split(':')[0]), ['apple-touch-icon.png'])
})

// --- actualizarIconosHtml: reescribe las declaraciones de íconos con los hashes vigentes ---

import { actualizarIconosHtml } from './lib/logo-assets.mjs'

test('actualizarIconosHtml: reemplaza las declaraciones viejas por las tres vigentes, una sola vez', () => {
  const html = '<head>\n    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />\n    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />\n    <title>x</title>\n  </head>'
  const hashes = { 'favicon.svg': 'aaaaaaaa', 'icon-192.png': 'bbbbbbbb', 'apple-touch-icon.png': 'cccccccc' }
  const nuevo = actualizarIconosHtml(html, hashes)
  assert.equal((nuevo.match(/<link rel="icon"/g) ?? []).length, 2)
  assert.match(nuevo, /href="\/favicon\.svg\?v=aaaaaaaa"/)
  assert.match(nuevo, /sizes="192x192" href="\/icon-192\.png\?v=bbbbbbbb"/)
  assert.match(nuevo, /href="\/apple-touch-icon\.png\?v=cccccccc"/)
  assert.match(nuevo, /<title>x<\/title>/)
  assert.equal(actualizarIconosHtml(nuevo, hashes), nuevo, 'idempotente')
})

test('actualizarIconosHtml: con otros hashes cambia solo el ?v= y sin <head> de íconos no inventa nada', () => {
  const base = actualizarIconosHtml('<head>\n    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />\n  </head>', { 'favicon.svg': '11111111', 'icon-192.png': '22222222', 'apple-touch-icon.png': '33333333' })
  const otro = actualizarIconosHtml(base, { 'favicon.svg': '99999999', 'icon-192.png': '22222222', 'apple-touch-icon.png': '33333333' })
  assert.match(otro, /favicon\.svg\?v=99999999/)
  assert.doesNotMatch(otro, /11111111/)
  assert.throws(() => actualizarIconosHtml('<html></html>', { 'favicon.svg': '1', 'icon-192.png': '2', 'apple-touch-icon.png': '3' }), /favicon/)
})
