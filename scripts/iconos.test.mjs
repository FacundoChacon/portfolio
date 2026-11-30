/**
 * Íconos del sitio (change `pulido-movil`, spec `iconos-del-sitio`): el monograma "FC" como
 * definición vectorial única (`src/data/monograma.js`) y los archivos que se generan desde ella.
 */
import assert from 'node:assert/strict'
import test from 'node:test'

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
