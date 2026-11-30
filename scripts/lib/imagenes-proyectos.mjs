/**
 * Presupuesto de peso de las fotos de proyectos (funciones puras, sin I/O).
 */

export const MAX_FOTO_BYTES = 80 * 1024
export const MAX_TOTAL_BYTES = 200 * 1024

const kb = (bytes) => Math.round(bytes / 1024)

/**
 * @param {{ name: string, bytes: number }[]} fotos
 * @returns {string[]} mensajes de las violaciones (vacío si cumple)
 */
export function violacionesDePeso(fotos) {
  const errores = fotos
    .filter((f) => f.bytes > MAX_FOTO_BYTES)
    .map((f) => `${f.name} pesa ${kb(f.bytes)} KB y el máximo es ${kb(MAX_FOTO_BYTES)} KB`)
  const total = fotos.reduce((s, f) => s + f.bytes, 0)
  if (total > MAX_TOTAL_BYTES) errores.push(`las fotos de proyectos suman ${kb(total)} KB y el máximo es ${kb(MAX_TOTAL_BYTES)} KB`)
  return errores
}
