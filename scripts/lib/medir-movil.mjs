/**
 * Funciones puras de `npm run medir:movil` (`scripts/medir-movil.mjs`): resumen de cuadros,
 * tiempo ocupado del hilo principal y evaluación de presupuestos. Sin navegador ni I/O.
 */

/**
 * Percentil por rango más cercano sobre una lista ordenada.
 * @param {number[]} ordenados
 * @param {number} q 0..1
 */
function percentil(ordenados, q) {
  return ordenados[Math.floor(q * (ordenados.length - 1))]
}

/**
 * Resume las duraciones de cuadro.
 * @param {number[]} duracionesMs
 * @returns {{ cuadros: number, p50: number, p95: number, max: number, lentos33: number, lentos50: number }}
 */
export function resumirCuadros(duracionesMs) {
  if (duracionesMs.length === 0) return { cuadros: 0, p50: 0, p95: 0, max: 0, lentos33: 0, lentos50: 0 }
  const ordenados = [...duracionesMs].sort((a, b) => a - b)
  return {
    cuadros: ordenados.length,
    p50: percentil(ordenados, 0.5),
    p95: percentil(ordenados, 0.95),
    max: ordenados[ordenados.length - 1],
    lentos33: ordenados.filter((d) => d > 33).length,
    lentos50: ordenados.filter((d) => d > 50).length,
  }
}

/**
 * Milisegundos de hilo principal ocupados por segundo.
 * @param {number[]} duracionesUs duraciones de las tareas en microsegundos (unidad de las trazas)
 * @param {number} segundos ventana medida
 * @returns {number}
 */
export function msOcupadoPorSegundo(duracionesUs, segundos) {
  if (!(segundos > 0)) throw new Error('msOcupadoPorSegundo: segundos debe ser > 0')
  const totalUs = duracionesUs.reduce((suma, d) => suma + d, 0)
  return totalUs / 1000 / segundos
}

/**
 * Compara las medidas con sus presupuestos (`{ max }` o `{ min }`). Una métrica sin medir cuenta
 * como violación para que un presupuesto no pase en silencio.
 * @param {{ medidas: Record<string, number>, presupuestos: Record<string, { max?: number, min?: number }> }} args
 * @returns {{ metrica: string, valor: number|null, umbral: number, tipo: 'max'|'min' }[]}
 */
export function evaluarPresupuestos({ medidas, presupuestos }) {
  const violaciones = []
  for (const [metrica, limites] of Object.entries(presupuestos)) {
    const valor = Number.isFinite(medidas[metrica]) ? medidas[metrica] : null
    for (const tipo of ['max', 'min']) {
      const umbral = limites[tipo]
      if (umbral === undefined) continue
      const incumple = valor === null || (tipo === 'max' ? valor > umbral : valor < umbral)
      if (incumple) violaciones.push({ metrica, valor, umbral, tipo })
    }
  }
  return violaciones
}
