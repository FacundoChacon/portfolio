/**
 * Contenedor ICO con imágenes PNG (funciones puras, sin I/O). Los PNG incrustados los soportan
 * Windows Vista en adelante y todos los navegadores; evita escribir bitmaps BMP a mano.
 */

/**
 * @param {{ tamaño: number, png: Buffer }[]} imagenes lado en px (1 a 256) y PNG cuadrado de ese lado
 * @returns {Buffer} contenido de un `.ico`
 * @throws {Error} sin imágenes, con un tamaño fuera de 1..256 o con un PNG vacío
 */
export function icoDesdePngs(imagenes) {
  if (imagenes.length === 0) throw new Error('icoDesdePngs: hace falta al menos una imagen')
  for (const { tamaño, png } of imagenes) {
    if (!Number.isInteger(tamaño) || tamaño < 1 || tamaño > 256) throw new Error(`icoDesdePngs: tamaño inválido ${tamaño} (1 a 256)`)
    if (!png || png.length === 0) throw new Error(`icoDesdePngs: falta el PNG de ${tamaño}x${tamaño}`)
  }
  const cabecera = Buffer.alloc(6)
  cabecera.writeUInt16LE(0, 0) // reservado
  cabecera.writeUInt16LE(1, 2) // tipo: ícono
  cabecera.writeUInt16LE(imagenes.length, 4)
  let desplazamiento = 6 + imagenes.length * 16
  const directorio = imagenes.map(({ tamaño, png }) => {
    const entrada = Buffer.alloc(16)
    const lado = tamaño === 256 ? 0 : tamaño // 0 significa 256
    entrada[0] = lado
    entrada[1] = lado
    entrada.writeUInt16LE(1, 4) // planos
    entrada.writeUInt16LE(32, 6) // bits por píxel
    entrada.writeUInt32LE(png.length, 8)
    entrada.writeUInt32LE(desplazamiento, 12)
    desplazamiento += png.length
    return entrada
  })
  return Buffer.concat([cabecera, ...directorio, ...imagenes.map(({ png }) => png)])
}
