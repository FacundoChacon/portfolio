/**
 * Funciones puras de resumen y presupuesto de `npm run medir:movil`
 * (`scripts/lib/medir-movil.mjs`). Las mediciones reales corren en Chromium
 * (`scripts/medir-movil.mjs`); acá solo se testea la aritmética.
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { evaluarPresupuestos, msOcupadoPorSegundo, resumirCuadros } from './lib/medir-movil.mjs'

test('resumirCuadros: cuenta cuadros, percentiles y cuadros lentos', () => {
  const r = resumirCuadros([16, 16, 16, 16, 40, 16, 16, 16, 16, 70])
  assert.equal(r.cuadros, 10)
  assert.equal(r.max, 70)
  assert.equal(r.p50, 16)
  assert.equal(r.p95, 40)
  assert.equal(r.lentos33, 2)
  assert.equal(r.lentos50, 1)
})

test('resumirCuadros: lista vacía devuelve ceros y un solo cuadro es su propio percentil', () => {
  assert.deepEqual(resumirCuadros([]), { cuadros: 0, p50: 0, p95: 0, max: 0, lentos33: 0, lentos50: 0 })
  const uno = resumirCuadros([22])
  assert.equal(uno.p50, 22)
  assert.equal(uno.p95, 22)
  assert.equal(uno.lentos33, 0)
})

test('msOcupadoPorSegundo: suma microsegundos y divide por la ventana', () => {
  // 2 tareas de 250 ms y 500 ms en 5 s → 750 ms / 5 s = 150 ms/s
  assert.equal(msOcupadoPorSegundo([250_000, 500_000], 5), 150)
  // otra ventana y otros datos
  assert.equal(msOcupadoPorSegundo([1_000_000], 2), 500)
})

test('msOcupadoPorSegundo: sin tareas da 0 y una ventana inválida es un error', () => {
  assert.equal(msOcupadoPorSegundo([], 5), 0)
  assert.throws(() => msOcupadoPorSegundo([1], 0), /segundos/)
  assert.throws(() => msOcupadoPorSegundo([1], -3), /segundos/)
})

test('evaluarPresupuestos: sin violaciones devuelve una lista vacía', () => {
  const v = evaluarPresupuestos({
    medidas: { cls: 0.002, lcp4g: 1700 },
    presupuestos: { cls: { max: 0.01 }, lcp4g: { max: 1900 } },
  })
  assert.deepEqual(v, [])
})

test('evaluarPresupuestos: nombra la métrica, el valor y el umbral violados', () => {
  const v = evaluarPresupuestos({
    medidas: { cls: 0.237, lcp4g: 1700, imagenesKB: 303 },
    presupuestos: { cls: { max: 0.01 }, lcp4g: { max: 1900 }, imagenesKB: { max: 70 } },
  })
  assert.deepEqual(v, [
    { metrica: 'cls', valor: 0.237, umbral: 0.01, tipo: 'max' },
    { metrica: 'imagenesKB', valor: 303, umbral: 70, tipo: 'max' },
  ])
})

test('evaluarPresupuestos: el borde exacto cumple y soporta mínimos', () => {
  assert.deepEqual(evaluarPresupuestos({ medidas: { a: 5 }, presupuestos: { a: { max: 5 } } }), [])
  const v = evaluarPresupuestos({ medidas: { b: 2 }, presupuestos: { b: { min: 3 } } })
  assert.deepEqual(v, [{ metrica: 'b', valor: 2, umbral: 3, tipo: 'min' }])
})

test('evaluarPresupuestos: una métrica sin medir es una violación (no pasa en silencio)', () => {
  const v = evaluarPresupuestos({ medidas: {}, presupuestos: { cls: { max: 0.01 } } })
  assert.deepEqual(v, [{ metrica: 'cls', valor: null, umbral: 0.01, tipo: 'max' }])
})
