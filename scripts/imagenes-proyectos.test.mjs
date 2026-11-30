/**
 * Presupuesto de peso de las fotos de proyectos (`public/project-*.webp`), design D3 de
 * `pulido-movil`: cada foto <= 80 KB y la suma <= 200 KB. El peso entra en el LCP en 4G lenta.
 */
import assert from 'node:assert/strict'
import { readdirSync, statSync } from 'node:fs'
import test from 'node:test'

import { MAX_FOTO_BYTES, MAX_TOTAL_BYTES, violacionesDePeso } from './lib/imagenes-proyectos.mjs'

const KB = 1024

test('violacionesDePeso: una foto sobre el límite individual se nombra con su peso', () => {
  const v = violacionesDePeso([
    { name: 'project-a.webp', bytes: 81 * KB },
    { name: 'project-b.webp', bytes: 10 * KB },
  ])
  assert.deepEqual(v, ['project-a.webp pesa 81 KB y el máximo es 80 KB'])
})

test('violacionesDePeso: la suma sobre el total se informa aunque cada foto cumpla', () => {
  const fotos = Array.from({ length: 4 }, (_, i) => ({ name: `project-${i}.webp`, bytes: 60 * KB }))
  assert.deepEqual(violacionesDePeso(fotos), ['las fotos de proyectos suman 240 KB y el máximo es 200 KB'])
})

test('violacionesDePeso: el borde exacto y la lista vacía cumplen', () => {
  assert.deepEqual(violacionesDePeso([{ name: 'project-a.webp', bytes: MAX_FOTO_BYTES }]), [])
  assert.deepEqual(violacionesDePeso([]), [])
  assert.equal(MAX_TOTAL_BYTES, 200 * KB)
})

test('public/project-*.webp respeta el presupuesto de peso', () => {
  const dir = new URL('../public/', import.meta.url)
  const fotos = readdirSync(dir)
    .filter((n) => /^project-.*\.webp$/.test(n))
    .map((name) => ({ name, bytes: statSync(new URL(name, dir)).size }))
  assert.ok(fotos.length >= 5, 'faltan fotos de proyectos en public/')
  assert.deepEqual(violacionesDePeso(fotos), [])
})
