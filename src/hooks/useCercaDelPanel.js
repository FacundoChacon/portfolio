import { useEffect, useState } from "react"

/** Distancia a la que se considera "cerca": ~1 pantalla (100 % del alto del viewport) por arriba y por abajo. */
const MARGEN = "100% 0px 100% 0px"

/**
 * Indica si el elemento está a menos de ~1 pantalla del viewport, con un único
 * `IntersectionObserver`. Una vez cerca no vuelve a "lejos" (las fotos ya se piden).
 * @param {{ current: Element|null }} ref
 * @returns {{ cerca: boolean, hayObservador: boolean }}
 */
export function useCercaDelPanel(ref) {
  const [hayObservador] = useState(() => typeof window !== "undefined" && typeof window.IntersectionObserver === "function")
  const [cerca, setCerca] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!hayObservador || !el) return undefined
    const observer = new window.IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setCerca(true)
          observer.disconnect()
        }
      },
      { rootMargin: MARGEN },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, hayObservador])

  return { cerca, hayObservador }
}
