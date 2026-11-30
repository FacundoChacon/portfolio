/**
 * Íconos del sitio (funciones puras, sin I/O): el favicon, el PNG de 192 y el ícono táctil salen
 * del monograma "FC" (`src/data/monograma.js`). `scripts/render-logo-assets.mjs` escribe los
 * archivos de `public/` y reescribe los `?v=` de `index.html`.
 */
import { monogramaSvg } from '../../src/data/monograma.js'

/** Favicon: el monograma sobre un cuadrado negro de 32x32 con esquinas redondeadas. */
export function faviconSvg() {
  return monogramaSvg()
}

/** Ícono táctil: sin esquinas redondeadas (iOS las aplica) y con más margen para que no corten las letras. */
export function touchIconSvg() {
  return monogramaSvg({ radioFondo: 0, margen: 3 })
}

/** Declaraciones `<link>` de los íconos, con el `?v=` (8 hex del SHA-256 del archivo) de cada uno. */
function enlacesDeIconos(hashes) {
  return [
    `<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=${hashes['favicon.svg']}" />`,
    `<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=${hashes['icon-192.png']}" />`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=${hashes['apple-touch-icon.png']}" />`,
  ]
}

const LINEA_DE_ICONO = /^([ \t]*)<link rel="(?:icon|apple-touch-icon)"[^>]*\/>[ \t]*\r?\n/gm

/**
 * Reemplaza las declaraciones de íconos de un HTML por las tres vigentes (una por ícono), en el lugar
 * de la primera que haya. Idempotente.
 * @param {string} html
 * @param {Record<string, string>} hashes hash por nombre de archivo (`favicon.svg`, `icon-192.png`, `apple-touch-icon.png`)
 * @returns {string}
 * @throws {Error} si el HTML no tiene ninguna declaración de ícono (el favicon)
 */
export function actualizarIconosHtml(html, hashes) {
  const primera = LINEA_DE_ICONO.exec(html)
  LINEA_DE_ICONO.lastIndex = 0
  if (!primera) throw new Error('actualizarIconosHtml: no se encontró la declaración del favicon en el HTML')
  const sangria = primera[1]
  const eol = primera[0].endsWith('\r\n') ? '\r\n' : '\n'
  const bloque = enlacesDeIconos(hashes).map((l) => `${sangria}${l}${eol}`).join('')
  const inicio = primera.index
  return html.slice(0, inicio) + bloque + html.slice(inicio).replace(LINEA_DE_ICONO, '')
}
