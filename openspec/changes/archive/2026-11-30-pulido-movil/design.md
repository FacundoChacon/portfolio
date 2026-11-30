# Design: pulido-movil

## Context

Motivación en `proposal.md`. Este documento fija la causa raíz de la barra, la línea base de rendimiento medida y las decisiones para cada frente. Gobernanza MEDIUM (UI/visual): el cierre es un checkpoint visual con capturas que el usuario aprueba antes del merge.

### Causa raíz del desborde de la barra (medido con Playwright sobre `vite preview`)

`SiteNav.jsx` muestra los enlaces de sección desde `md` (768 px) en una sola fila `flex justify-between` sin encogimiento (`whitespace-nowrap`, `min-width:auto`). La fila necesita:

| Pieza | Ancho |
|---|---|
| Marca `NavBrand` | 92 px |
| 5 enlaces (`px-3`, `tracking-[0.2em]`, `gap-1`) | 732 px |
| 6 enlaces (con Testimonios) | 910 px |
| CTA "Armá tu web" + "CV" + "Hablemos" (`gap-2`) | 322 px |
| Total con 5 / 6 enlaces (+ 2 gaps de 8 px) | **1162 / 1340 px** |

La caja de contenido máxima es `max-w-6xl` (1152) − `px-6` (48) = **1104 px**. Resultado: `nav.scrollWidth` (1186) > `clientWidth` en **todos** los anchos desde 768 px; entre 768 y ~1209 px "Hablemos" (y parte de "CV") quedan fuera de pantalla. No hay scroll horizontal de la página porque el `header` es `fixed`, por eso el bug se ve como controles cortados. Además, a 320 px sobra 1 px (marca 65 + CTA 232 + gaps + `px-4`).

Como el ancho de cada enlace es determinista (JetBrains Mono: 0,6 em de avance; a 12 px + tracking 0,2 em = 9,6 px por carácter), se puede calcular sin navegador: `"//01" + "INICIO"` = 10 car. × 9,6 + 6 (gap) + 24 (padding) = 126 px, que coincide con lo medido.

### Línea base de rendimiento móvil

Medido el 2026-11-30 sobre el build de producción (`vite preview`), Chromium headless de Playwright 1.65.1, perfil `Pixel 7` (412×915, DPR 2,625), `Emulation.setCPUThrottlingRate` 4x y, donde se indica, red "4G lenta" (150 ms, 1,6 Mbps). Scripts en el scratchpad de la sesión; se versionan como `scripts/medir-movil.mjs` (tarea 2.1).

| Métrica | Línea base | Nota |
|---|---|---|
| JS inicial | 81 KB gz (index) + Configurador 10 KB gz diferido | ya dividido; 1 tarea larga de 72 ms en toda la carga |
| CSS | 9,7 KB gz | |
| Fuentes | 115 KB (serif 75 KB precargada, mono 40 KB **sin** precarga) | |
| Imágenes en la primera carga | **303 KB** (retrato 57 KB + las 5 fotos de proyectos 246 KB, todas `eager`; `project-3-esquinas.webp` sola pesa 135 KB) | proyectos está debajo del pliegue |
| FCP / LCP sin limitar red | 452 / 452 ms (CPU 4x) | con compuerta |
| LCP con 4G lenta | **2,73 s** (retrato) | compite con 246 KB de fotos fuera de pantalla |
| CLS de carga | **0,237** | causado por el swap de JetBrains Mono: el subtítulo del hero cambia de corte de línea (+24 px) y los CTA de la barra se ensanchan. Bloqueando la mono → 0. Precargándola → 0 |
| Hilo principal con el panel de proyectos a la vista (reposo) | **613 ms/s** | 55 ms/s con el panel fuera de pantalla: el tanque de LCL (canvas a DPR 1,5 redibujado a 30 fps + subida de textura) |
| Mismo, emulando DPR 1 | 400 ms/s | −35 % |
| Scroll completo (ida y vuelta, traza de 6 s): dibujo del compositor (`SoftwareRenderer::DoDrawQuad`) | **501–541 ms** | sin `backdrop-filter` en la barra: 217 ms (**−57 %**). Sin los desenfoques de paneles (About, proyectos, barra del panel): sin cambio medible |
| Scroll: `Commit` del hilo principal | **466–492 ms** | ocultando el canvas del LCL: 190 ms (**−61 %**) |
| Retícula hexagonal (`mask-image`), `drop-shadow` de las cards, sombras neumórficas | sin impacto medible (±10 % de ruido) | se descartan como causa |

Advertencia de método: el headless usa compositor por software y el throttling de CPU solo afecta al hilo principal, así que los ms absolutos no son los de un teléfono real; las **diferencias relativas** entre variantes sí orientan. Los cuadros de `requestAnimationFrame` en headless no reflejan el jank de composición (siempre 16,7 ms), por eso se usan trazas.

### Resultado después de aplicar (medido el 2026-11-30 con `npm run medir:movil`, mismo método)

| Métrica | Línea base (design) | Línea base reproducida | Después |
|---|---|---|---|
| Desborde de la barra, 320–1440 px (5 y 6 enlaces) | 178 anchos con desborde | 178 | **0** |
| CLS de carga, 412 px con red 4G lenta | 0,237 | 0,237 | **0** |
| CLS a 360 px sin compuerta / a 412 sin limitar red | 0 | 0 | 0 |
| LCP sin limitar red | 452 ms | 412 ms | **336–344 ms** |
| LCP con 4G lenta | 2,73 s | 2,72 s | **1,67 s** |
| Imágenes en la primera carga | 303 KB | 303 KB | **57 KB** |
| Hilo principal con el panel visible | 613 ms/s | 463 ms/s | **176 ms/s** (−62 %) |
| `Commit` durante el scroll | 466–492 ms | 463–479 ms | **338–340 ms** (−29 %) |
| `DoDrawQuad` durante el scroll | 501–541 ms | 495–520 ms | **197–204 ms** (−60 %) |

Desvíos respecto del diseño original (a mostrar en el checkpoint):
- **`Commit` −29 % y no −50 %.** Pausar el tanque durante el scroll y bajarlo a DPR 1 / 15 fps recorta `Commit` de ~470 a ~340 ms, pero el piso con el canvas presente es ~330 ms: ocultarlo con `visibility:hidden` lo baja a ~163 ms aunque no se redibuje, y ni `will-change` ni `contain:strict` cambian nada. Llegar a −50 % obligaría a ocultar el líquido durante el scroll, que el usuario no aprobó; el presupuesto de `medir:movil` queda en −25 % (≤ 359 ms).
- **Línea base propia.** El hilo principal reproducido da 463 ms/s y no 613 (variación de la máquina); los porcentajes se calculan contra la medición reproducida con el mismo script.
- **Recompresión de `project-3-esquinas.webp` a calidad 0,45** (no ~75): el codificador WebP de Chromium con calidad 0,75 solo llega a 115 KB; 0,45 da 77 KB (≤ 80 KB) con las mismas dimensiones 1000×703. Se compara visualmente en el checkpoint.
- **Medida de ícono táctil:** el margen de `monogramaSvg` es 3/32 (el dibujo se achica al 81 %) para que el redondeo de iOS no corte las letras.

## Goals / Non-Goals

**Goals:**
- Cero desborde de la barra entre 320 y 1440 px, con 5 y con 6 enlaces.
- CLS de carga ≤ 0,01; LCP en 4G lenta ≤ 1,9 s (objetivo ~1,7 s) y sin empeorar el LCP sin limitar red en más de 10 %.
- Hilo principal con el panel visible ≤ 250 ms/s; `Commit` y `DoDrawQuad` durante el scroll al menos −40 % cada uno.
- Íconos "FC" reproducibles, con `favicon.ico` real y versión en los enlaces.

**Non-Goals:**
- Tocar la compuerta (secuencia, tiempos, decoración) o la animación de escritura del hero.
- Reducir el JS inicial: con 81 KB gz y una sola tarea larga de 72 ms no es el cuello de botella; el configurador ya está diferido.
- Quitar la retícula hexagonal, el foil o las sombras: medido sin impacto.
- Cambiar el glifo Eva o la imagen para compartir.

## Decisions

### D1. Barra: enlaces de sección desde `xl` (1280 px), compactados, y "Hablemos" oculto en escritorio
- `ul` de enlaces: `hidden xl:flex`; botón de menú y panel móvil: `xl:hidden`; el `matchMedia` que cierra el menú usa el mismo corte. El corte vive en una constante `NAV_ESCRITORIO_MIN_PX = 1280` en `utils/siteNav.js`, con un test que la ata al `screens.xl` de Tailwind (por defecto 1280).
- Enlaces de escritorio: `px-2` y `tracking-[0.12em]`, `gap-0` entre `li` (el menú móvil conserva su estilo).
- "Hablemos": `xl:hidden` (el enlace "//0N Contáctame" lleva al mismo `#contacto` y queda marcado por el scroll-spy).
- Presupuesto con 6 enlaces: 92 + 8 + ~771 + 8 + 209 (Armá tu web + CV) ≈ **1088 ≤ 1104 px**. Con 5 enlaces ≈ 936 px.
- Entre 768 y 1279 px la fila es marca + 3 CTA + menú ≈ 474 px: holgada.
- Bajo 360 px los CTA usan `px-2` (`min-[360px]:px-3`): −16 px, cierra el desborde de 1 px a 320.
- Guard puro: `anchoFilaEscritorio(links, opciones)` en `utils/siteNav.js` calcula el ancho con el avance fijo de la mono y el test exige ≤ 1104 para `NAV_LINKS` completos (6). Verificación real: `scripts/medir-movil.mjs --barra` recorre 320–1440 px (paso 8 px más 359/360/767/768/1279/1280) inyectando un 6.º enlace y falla si `nav.scrollWidth > nav.clientWidth` o algún hijo pasa el borde derecho.
- Alternativas descartadas: `max-w-7xl` solo para la barra (desalinea la marca del contenido); quitar los códigos `//0N` (son identidad del sistema); corte en `lg` (1024: la fila de 6 enlaces no entra en 976 px).

### D2. Fuentes: precargar también JetBrains Mono
- `PRELOAD_FONT_STEMS = ['noto-serif-display-latin-wdth-normal', 'jetbrains-mono-latin-wght-normal']`. La mono se usa en el primer render de ambas páginas (kicker/subtítulo del hero, CTA de la barra, etiquetas del configurador), así que no hay advertencia de precarga ociosa.
- Medido: CLS 0,237 → 0 con y sin limitar red, y el LCP en 4G lenta pasa a ~1,55–1,6 s en combinación con D3.
- Alternativas: `font-display: optional` (en la primera visita con red lenta la mono podría no mostrarse nunca: pierde identidad); fallback con `size-adjust` (el monospace genérico varía por sistema: Consolas 0,55 em, Droid Sans Mono 0,6 em; no hay un ajuste único).

### D3. Fotos de proyectos diferidas y con presupuesto
- `ProyectoCard`: `loading="lazy"` + `decoding="async"` (ya está) + `width/height` (ya están). Para que las cards recortadas horizontalmente por la ventana del carrusel no aparezcan vacías al navegar, el panel pasa a `loading="eager"` todas sus fotos cuando la sección entra a ~1 pantalla de distancia (un único `IntersectionObserver` con `rootMargin` en el panel; sin observador → `eager`).
- `project-3-esquinas.webp` (1000×703, 135 KB) se recomprime a calidad ~75 manteniendo dimensiones y ruta (no cambian los datos): objetivo ≤ 80 KB. La recompresión se hace con un script puntual (`canvas.toDataURL('image/webp', q)` en Playwright, sin dependencias nuevas) y el resultado se versiona.
- Test de presupuesto en `node --test`: cada `public/project-*.webp` ≤ 80 KB y la suma ≤ 200 KB.
- Medido (bloqueando las fotos de proyectos como aproximación): LCP 4G lenta 2,73 s → 1,74–1,79 s.

### D4. Barra sin `backdrop-filter` en táctil
- En `index.css`: `@media (hover: none), (pointer: coarse) { .eva-nav-glass { backdrop-filter: none; background-color: rgb(5 5 5 / 0.96) } }`. El escritorio con mouse conserva el cristal.
- El test de contraste de la barra (`eva-glass.test.mjs` / el que verifica la barra) se extiende para el alfa 0,96 sobre blanco (≥ 4.5:1 para violeta claro, papel y gris).
- Los desenfoques de los paneles (About, proyectos) se mantienen: medidos sin impacto (no son `fixed`).
- Medido: `DoDrawQuad` durante el scroll −57 %.

### D5. Tanque de LCL liviano en táctil
- Detección: `matchMedia('(hover: none), (pointer: coarse)')`, escuchado en vivo.
- `dprAcotado(dpr, { tactil })`: tope 1 en táctil (1,5 con mouse).
- `intervaloCuadro({ energy, tactil })`: ambiental a 1000/15 ms en táctil (1000/30 con mouse); con energía (toque) sigue a tasa completa.
- Pausa en scroll: escucha `scroll` pasiva en `window` solo en táctil; mientras hay scroll el `tick` no dibuja ni avanza el reloj (sin pedir rAF), y 150 ms después del último evento se reanuda con `last = null` (sin saltos, igual que tras pestaña oculta). Lógica pura: `debePausarPorScroll({ ahora, ultimoScroll, tactil })` en `utils/lcl.js`.
- Criterio: hilo principal ≤ 250 ms/s con el panel visible (línea base 613; DPR 1 solo ya da 400), `Commit` durante el scroll −50 %.
- Alternativa descartada: congelar el líquido en táctil (pierde la ondulación que el usuario aprobó).

### D6. Monograma "FC" como definición vectorial única
- Nuevo `src/data/monograma.js` con la geometría de "F" y "C" como polígonos rectos (estilo de trazo recto del logotipo, sin curvas: la C es un bloque con esquinas biseladas) en una grilla de 32×32: alto de letra ~18 unidades, trazo 5 (≥ 4 = 1/8), hueco entre letras ≥ 2 (1/16), centradas.
- Colores desde `eva-tokens.js`: letras `EVA_COLORS.violet` (#9B5CF0, rol primario, como el relleno de los CTA), guardado en una única constante `COLOR_LETRAS` de `src/data/monograma.js` para cambiarlo fácil (el usuario comparó con el violeta claro #B08AFF y prefirió #9B5CF0), sombra dura `EVA_COLORS.orange` (#FF7A1A, rol secundario) desplazada (+1,5, +1,5) sin desenfoque —la misma firma visual que `shadow-[6px_6px_0_0_var(--eva-secondary)]` del CTA del hero—, fondo `EVA_COLORS.black` (#050505). A 16 px la sombra queda como un filo naranja de ~0,75 px en los bordes inferior y derecho (el "brillo sutil" pedido); a 180 px es una sombra dura visible.
- `monogramaSvg({ tamaño, radioFondo, margen })` produce el SVG; `scripts/lib/logo-assets.mjs` cambia `faviconSvg()` (rx 4) y `touchIconSvg()` (rx 0, margen mayor para el redondeo de iOS) a usar el monograma. Sin `<text>`: el favicon no puede cargar las fuentes del sitio.
- `scripts/render-logo-assets.mjs` (el comando sigue siendo `npm run logo:assets`) renderiza con Playwright: `favicon.svg`, PNG de 16/32/48 → `favicon.ico`, `icon-192.png`, `apple-touch-icon.png` (180).
- `favicon.ico`: contenedor ICO con entradas PNG (soportado desde Windows Vista y por todos los navegadores), armado por una función pura `icoDesdePngs([{ tamaño, png }])` en `scripts/lib/ico.mjs`: cabecera `00 00 01 00`, cantidad, directorio de 16 bytes por entrada y los PNG concatenados. Testeable sin navegador.
- Alternativas: extraer los contornos de Noto Serif Display (agrega una dependencia y las serifas se empastan a 16 px); violeta claro #B08AFF para las letras (más contraste, pero se aleja del violeta de relleno de los CTA; queda como opción si el usuario lo prefiere en el checkpoint).

### D7. Versión en los enlaces de íconos y guarda del ICO
- `index.html` declara `/favicon.svg?v=H`, `/icon-192.png?v=H` (`type="image/png" sizes="192x192"`) y `/apple-touch-icon.png?v=H`, con `H` = primeros 8 hex del SHA-256 de cada archivo. `/configurador` hereda la cabecera por `routeHtmlPlugin`.
- `render-logo-assets.mjs` reescribe los `?v=` de `index.html` al regenerar; un test en `node --test` recalcula los hashes y falla nombrando el ícono si no coinciden.
- `/favicon.ico` no lleva enlace (los navegadores y Google lo piden por convención); `vercel.json` no se toca: Vercel sirve primero los archivos estáticos y el rewrite solo aplica a rutas sin archivo.
- `verify:build` (`checkBuiltPages` o una función nueva `checkFaviconIco` en `scripts/lib/deploy-config.mjs`, testeada) falla si `dist/favicon.ico` no existe o no empieza con `00 00 01 00`.

### D8. Medición reproducible
- `scripts/medir-movil.mjs` (`npm run medir:movil`, fuera de `ci` porque necesita Chromium): levanta `vite preview`, corre las mediciones de la tabla (CLS, LCP con y sin red lenta, bytes por tipo, ms/s del hilo principal con el panel visible, `Commit`/`DoDrawQuad` durante el scroll) y el barrido de la barra; imprime una tabla y sale con código ≠ 0 si un presupuesto no se cumple. Las funciones de resumen/umbral van en `scripts/lib/medir-movil.mjs` con tests puros.

## Risks / Trade-offs

- [La precarga de la mono suma 40 KB al camino crítico] → D3 libera 246 KB de la primera carga; el criterio de LCP (≤ +10 % sin limitar red) se mide en 4.1/6.x. Plan B: volver a solo la serif y aceptar el CLS bajo la compuerta.
- [Fotos diferidas aparecen tarde al navegar el carrusel] → precarga `eager` al acercarse la sección (D3).
- [En tablets con mouse (iPad con trackpad) `hover:hover` mantiene el cristal] → aceptable: el costo es el de un escritorio.
- [Ocultar "Hablemos" en escritorio quita un CTA visible] → "Contáctame" cubre el destino; si el usuario lo quiere visible se revisa en el checkpoint (ajustar `tracking` a 0,1 em da margen).
- [Los números absolutos del headless no son los de un teléfono real] → los criterios se expresan como la misma medición antes/después; el checkpoint incluye una prueba manual en el teléfono del usuario.
- [Google tarda en refrescar el favicon] → ICO real + PNG ≥ 48 px + pedido de reindexación (manual, del usuario).
- [Cambiar el hash obliga a editar `index.html`] → lo hace el propio script; el test evita olvidarlo.

## Migration Plan

1. Merge a `main` tras el visto bueno visual → deploy de Vercel.
2. Post-deploy: comprobar `curl -I https://www.facucode.dev/favicon.ico` → `image/x-icon` (o `image/vnd.microsoft.icon`), no `text/html`.
3. Usuario: Search Console → Inspección de URL de `https://www.facucode.dev/` → Solicitar indexación; en el teléfono, quitar y volver a agregar el acceso directo.
4. Rollback: revertir el merge; los íconos viejos vuelven con su propio `?v=`.
