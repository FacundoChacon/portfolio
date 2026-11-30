/**
 * Lógica pura de la barra de navegación: enlaces con códigos de sistema,
 * sección activa y teclas del menú móvil. Sin DOM, para poder testearla.
 */

/** Altura de la barra fija: 64px (h-16) + franja de 6px (h-1.5). Debe coincidir con `--eva-nav-h` en `index.css`. */
export const NAV_HEIGHT_PX = 70

/** Código de sistema de la marca. */
export const BRAND_CODE = '00'

/**
 * Enlaces de la home, en orden de documento.
 * @type {{ id: string, label: string, code: string }[]}
 */
export const NAV_LINKS = [
  { id: 'presentacion', label: 'Inicio', code: '01' },
  { id: 'quien-soy', label: 'Quién soy', code: '02' },
  { id: 'proyectos', label: 'Proyectos', code: '03' },
  { id: 'stack', label: 'Stack', code: '04' },
  { id: 'testimonios', label: 'Testimonios', code: '05' },
  { id: 'contacto', label: 'Contáctame', code: '06' },
]

/**
 * Enlaces visibles: quita los ids ocultos y renumera los códigos por posición
 * (`01`, `02`, …) para que la secuencia no tenga huecos.
 * @param {{ id: string, label: string, code: string }[]} links
 * @param {string[]} hiddenIds ids a omitir; los inexistentes se ignoran
 * @returns {{ id: string, label: string, code: string }[]} copia nueva, sin mutar `links`
 */
export function visibleNavLinks(links, hiddenIds) {
  return links
    .filter((link) => !hiddenIds.includes(link.id))
    .map((link, index) => ({ ...link, code: String(index + 1).padStart(2, '0') }))
}

/**
 * Ancla de una sección.
 * @param {string} id
 * @returns {string} p. ej. `#proyectos`
 */
export function navHref(id) {
  return `#${id}`
}

/**
 * Código de sistema visible.
 * @param {string} code
 * @returns {string} p. ej. `//03`
 */
export function navCode(code) {
  return `//${code}`
}

/**
 * Sección activa: la última de `order` presente entre las que intersectan la
 * zona de lectura (la que acaba de entrar; la anterior solo asoma por su borde
 * inferior). Independiente del orden de llegada de las entradas.
 * @param {string[]} order ids en orden de documento
 * @param {Set<string>} intersectingIds
 * @returns {string|null}
 */
export function pickActiveSection(order, intersectingIds) {
  return [...order].reverse().find((id) => intersectingIds.has(id)) ?? null
}

/**
 * Opciones del `IntersectionObserver`: zona de lectura entre el borde inferior
 * de la barra y el 40% superior del viewport.
 * @param {number} navHeightPx
 * @returns {{ rootMargin: string, threshold: number }}
 */
export function sectionObserverOptions(navHeightPx) {
  return { rootMargin: `-${navHeightPx}px 0px -60% 0px`, threshold: 0 }
}

/**
 * Acción de teclado del menú móvil.
 * @param {string} key valor de `KeyboardEvent.key`
 * @param {boolean} isOpen
 * @returns {'close'|null}
 */
export function menuKeyAction(key, isOpen) {
  return key === 'Escape' && isOpen ? 'close' : null
}

/** Ancho mínimo (px) desde el que se muestran los enlaces de sección en la barra. Es el `xl` de Tailwind (1280): la fila de 6 enlaces no entra antes. */
export const NAV_ESCRITORIO_MIN_PX = 1280

/** Medidas de la fila de escritorio (JetBrains Mono a 12 px: avance fijo de 0,6 em por carácter). */
const NAV_FUENTE_PX = 12
const NAV_AVANCE_MONO_EM = 0.6
const NAV_HUECO_CODIGO_PX = 6 // `gap-1.5` entre el código y la etiqueta
const NAV_MARCA_PX = 92 // `NavBrand`
const NAV_HUECO_FILA_PX = 8 // `gap-2` de la barra

/**
 * Ancho de un enlace de sección de escritorio, calculado sin navegador.
 * @param {{ label: string, code: string }} link
 * @param {{ pxEnlace: number, trackingEm: number }} estilo relleno horizontal (px) y `letter-spacing` (em)
 * @returns {number}
 */
export function anchoEnlaceEscritorio(link, { pxEnlace, trackingEm }) {
  const caracteres = navCode(link.code).length + [...link.label].length
  const porCaracter = (NAV_AVANCE_MONO_EM + trackingEm) * NAV_FUENTE_PX
  return caracteres * porCaracter + NAV_HUECO_CODIGO_PX + 2 * pxEnlace
}

/**
 * Ancho de toda la fila de escritorio: marca + enlaces + CTA, para compararlo con la caja útil
 * de la barra (1104 px = `max-w-6xl` menos `px-6`).
 * @param {{ label: string, code: string }[]} links
 * @param {{ pxEnlace: number, trackingEm: number, gapEnlaces: number, ctasPx: number }} opciones
 *   `ctasPx`: ancho del grupo de CTA visibles (con "Armá tu web" y CV: 209; con "Hablemos": 322)
 * @returns {number}
 */
export function anchoFilaEscritorio(links, { pxEnlace, trackingEm, gapEnlaces, ctasPx }) {
  const enlaces = links.reduce((suma, link) => suma + anchoEnlaceEscritorio(link, { pxEnlace, trackingEm }), 0)
  const huecos = Math.max(0, links.length - 1) * gapEnlaces
  return NAV_MARCA_PX + NAV_HUECO_FILA_PX + enlaces + huecos + NAV_HUECO_FILA_PX + ctasPx
}
