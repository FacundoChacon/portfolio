/**
 * Helpers para levantar `vite preview` sobre un build ya hecho (los usan los scripts que
 * manejan Chromium con Playwright: `medir-movil.mjs` y `e2e/*.e2e.mjs`).
 */
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../../', import.meta.url))

export function puertoLibre() {
  return new Promise((resolve, reject) => {
    const srv = createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address()
      srv.close(() => resolve(port))
    })
  })
}

/**
 * Levanta `vite preview` en un puerto libre y espera a que responda.
 * @param {{ outDir?: string }} [opts] `outDir`: carpeta del build (por defecto `dist/`).
 * @returns {Promise<{ url: string, proc: import('node:child_process').ChildProcess }>}
 */
export async function levantarPreview({ outDir } = {}) {
  const port = await puertoLibre()
  const args = ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1']
  if (outDir) args.push('--outDir', outDir)
  const proc = spawn(process.execPath, args, { cwd: root, stdio: 'ignore' })
  const url = `http://127.0.0.1:${port}/`
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).ok) return { url, proc }
    } catch {
      /* todavía no escucha */
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  proc.kill()
  throw new Error('vite preview no respondió (¿corriste npm run build?)')
}
