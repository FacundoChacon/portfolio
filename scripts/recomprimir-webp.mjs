/**
 * Recomprime un .webp conservando sus dimensiones, con el codificador WebP de Chromium
 * (`canvas.toDataURL`), sin dependencias nuevas. Puntual y manual; el resultado se versiona.
 *
 * Uso: `node scripts/recomprimir-webp.mjs public/project-3-esquinas.webp 0.75`
 * Escribe sobre el mismo archivo solo si el resultado pesa menos que el original.
 */
/* global document, Image */
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const [archivo, calidadArg = '0.75'] = process.argv.slice(2)
const calidad = Number(calidadArg)
if (!archivo || !(calidad > 0 && calidad <= 1)) {
  console.error('Uso: node scripts/recomprimir-webp.mjs <archivo.webp> [calidad 0-1]')
  process.exit(1)
}

const original = readFileSync(archivo)
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const dataUrl = await page.evaluate(
    async ({ b64, q }) => {
      const img = new Image()
      img.src = `data:image/webp;base64,${b64}`
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      canvas.getContext('2d').drawImage(img, 0, 0)
      return canvas.toDataURL('image/webp', q)
    },
    { b64: original.toString('base64'), q: calidad },
  )
  const nuevo = Buffer.from(dataUrl.split(',')[1], 'base64')
  console.log(`${archivo}: ${original.length} B -> ${nuevo.length} B (calidad ${calidad})`)
  if (nuevo.length < original.length) writeFileSync(archivo, nuevo)
  else console.log('sin cambios: el resultado no es más liviano')
} finally {
  await browser.close()
}
