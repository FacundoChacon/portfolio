/**
 * Monograma "FC" de los íconos del sitio (change `pulido-movil`, spec `iconos-del-sitio`): definición
 * vectorial única en una grilla de 32x32. La consume `scripts/lib/logo-assets.mjs` para generar
 * `favicon.svg`, `favicon.ico`, `icon-192.png` y `apple-touch-icon.png`.
 *
 * Las letras son polígonos rectos (la C es un bloque con las esquinas izquierdas biseladas), sin texto:
 * el favicon no puede cargar las fuentes del sitio. Sin curvas, a 16 px las dos letras se leen separadas.
 */
import { EVA_COLORS } from '../styles/eva-tokens.js'

/** Lado de la grilla del ícono. */
export const GRILLA = 32

/**
 * Colores del monograma. Cada uno vive en una sola constante para cambiarlo fácil: el rol primario
 * (violeta de relleno) para las letras, el secundario (naranja) para la sombra dura y el negro del sistema.
 */
export const COLOR_LETRAS = EVA_COLORS.violet
export const COLOR_SOMBRA = EVA_COLORS.orange
export const COLOR_FONDO = EVA_COLORS.black

/**
 * Medidas en unidades de la grilla: trazo >= 4 (1/8), hueco entre letras >= 2 (1/16), sombra <= 2 (1/16).
 * `x0`/`y0` son la esquina superior izquierda de la F; ambas letras miden `alto` y `anchoLetra`.
 */
export const MONOGRAMA = {
  trazo: 4.5,
  hueco: 2,
  sombra: 1.5,
  alto: 18,
  anchoLetra: 11,
  bisel: 3,
  x0: 4,
  y0: 7,
}

/** F: tallo vertical, barra superior y barra media más corta. */
export function letraF({ trazo, anchoLetra, alto, x0, y0 } = MONOGRAMA) {
  const x1 = x0 + anchoLetra
  const xTallo = x0 + trazo
  const yBarra = y0 + trazo
  const yMedia = y0 + 7 // la barra media arranca 2,5 unidades bajo la superior
  return [
    [x0, y0],
    [x1, y0],
    [x1, yBarra],
    [xTallo, yBarra],
    [xTallo, yMedia],
    [x1 - 1, yMedia],
    [x1 - 1, yMedia + trazo],
    [xTallo, yMedia + trazo],
    [xTallo, y0 + alto],
    [x0, y0 + alto],
  ]
}

/** C: bloque abierto a la derecha con las esquinas izquierdas biseladas. */
export function letraC({ trazo, hueco, anchoLetra, alto, bisel, x0, y0 } = MONOGRAMA) {
  const xi = x0 + anchoLetra + hueco // borde izquierdo de la C
  const xd = xi + anchoLetra
  const y1 = y0 + alto
  return [
    [xi + bisel, y0],
    [xd, y0],
    [xd, y0 + trazo],
    [xi + trazo, y0 + trazo],
    [xi + trazo, y1 - trazo],
    [xd, y1 - trazo],
    [xd, y1],
    [xi + bisel, y1],
    [xi, y1 - bisel],
    [xi, y0 + bisel],
  ]
}

const redondear = (n) => String(Math.round(n * 1000) / 1000)

/** Path `M x y L x y … Z` de uno o más polígonos, con sus puntos mapeados por `mapa`. */
function pathDe(poligonos, mapa) {
  return poligonos
    .map((poligono) => `M${poligono.map(([x, y]) => mapa([x, y]).map(redondear).join(' ')).join('L')}Z`)
    .join('')
}

/**
 * SVG del monograma: fondo negro, sombra dura naranja desplazada (+sombra, +sombra) y las letras encima.
 * @param {{ radioFondo?: number, margen?: number }} [opciones] `radioFondo`: esquinas del fondo
 *   (0 = sin redondeo, p. ej. el ícono táctil, que redondea iOS); `margen`: unidades libres por lado
 *   (el dibujo se achica desde el centro; el ícono táctil usa más para que el redondeo no corte las letras)
 * @returns {string}
 */
export function monogramaSvg({ radioFondo = 4, margen = 0 } = {}) {
  const k = (GRILLA - 2 * margen) / GRILLA
  const centro = GRILLA / 2
  const escalar = ([x, y]) => [centro + (x - centro) * k, centro + (y - centro) * k]
  const desplazar = ([x, y]) => escalar([x + MONOGRAMA.sombra, y + MONOGRAMA.sombra])
  const letras = [letraF(), letraC()]
  const rx = radioFondo > 0 ? ` rx="${radioFondo}"` : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRILLA} ${GRILLA}">` +
    `<rect width="${GRILLA}" height="${GRILLA}"${rx} fill="${COLOR_FONDO}"/>` +
    `<path d="${pathDe(letras, desplazar)}" fill="${COLOR_SOMBRA}"/>` +
    `<path d="${pathDe(letras, escalar)}" fill="${COLOR_LETRAS}"/>` +
    `</svg>\n`
  )
}
