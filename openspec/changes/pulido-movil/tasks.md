# Tasks: pulido-movil

Strict TDD: cada tarea de código sigue RED → GREEN → TRIANGULATE → REFACTOR. Antes de tocar un archivo con tests, correr su safety net (`node --test scripts/<archivo>.test.mjs`) y registrar el conteo. Los tests que fijaban el comportamiento anterior se actualizan **primero** (RED) y después el código.

## 1. Medición reproducible

- [x] 1.1 RED/GREEN: crear `scripts/lib/medir-movil.mjs` con funciones puras de resumen (`resumirCuadros`, `msOcupadoPorSegundo`, `evaluarPresupuestos({ medidas, presupuestos })` que devuelve las violaciones con nombre de métrica, valor y umbral) y `scripts/medir-movil.test.mjs` (≥ 2 casos por función, incluido un presupuesto violado). Verificar: `node --test scripts/medir-movil.test.mjs` en verde.
- [x] 1.2 Crear `scripts/medir-movil.mjs` (CLI, Playwright, perfil Pixel 7, CPU 4x, red 4G lenta opcional; levanta `vite preview`) que mide CLS, LCP (con y sin red lenta), bytes por tipo en la primera carga, ms/s del hilo principal con el panel de proyectos visible, `Commit` y `DoDrawQuad` durante un scroll ida y vuelta, y el barrido de la barra 320–1440 px (paso 8 + 359/360/767/768/1279/1280, inyectando un 6.º enlace). Agregar `"medir:movil"` a `package.json` (fuera de `ci`). Verificar: sobre el build actual reproduce la línea base de design.md (±15 %) y sale con código ≠ 0 porque la barra desborda.

## 2. Barra sin desbordes

- [x] 2.1 RED: en `scripts/site-nav.test.mjs` testear `NAV_ESCRITORIO_MIN_PX === 1280` atado a `screens.xl` de Tailwind (por defecto) y `anchoFilaEscritorio(links, { pxEnlace: 8, trackingEm: 0.12, gapEnlaces: 0 })` con el avance de la mono (0,6 em a 12 px): `≤ 1104` para los 6 `NAV_LINKS` y `> 1104` con el estilo anterior (`px 12, tracking 0.2, gap 4`) como triangulación. GREEN: implementar en `src/utils/siteNav.js`. Verificar: test en verde y el valor para "//01 INICIO" con el estilo viejo da 126 px (medido).
- [x] 2.2 RED: en `scripts/site-nav-classes.test.mjs` exigir que la lista de escritorio use `hidden xl:flex` (sin `md:flex`), que el botón de menú y el panel móvil usen `xl:hidden`, que el `matchMedia` use `NAV_ESCRITORIO_MIN_PX`, que los enlaces de escritorio usen `px-2` y `tracking-[0.12em]` sin `gap-1` en el `ul`, que "Hablemos" lleve `xl:hidden` y que los CTA tengan `px-2 min-[360px]:px-3`. GREEN: cambiar `src/components/SiteNav.jsx`. Verificar: tests de la barra en verde y `npm run lint`.
- [x] 2.3 Verificar con `npm run build && npm run medir:movil -- --barra`: ningún ancho de 320 a 1440 px desborda, con 5 y con 6 enlaces; el menú se abre y cierra con Escape a 1024 px y se cierra al pasar a 1280 px.

## 3. Fuentes del primer render sin saltos

- [x] 3.1 RED: actualizar en `scripts/font-preload.test.mjs` el test de `PRELOAD_FONT_STEMS` para exigir la serif **y** `jetbrains-mono-latin-wght-normal` (y que ambos stems aparezcan en `src/styles/fonts.css`). GREEN: agregar el stem en `scripts/lib/font-preload.mjs` y actualizar su comentario (design D2). Verificar: `node --test scripts/font-preload.test.mjs` en verde y `npm run build && npm run verify:build` con dos precargas en `/` y `/configurador`.
- [x] 3.2 Verificar con `npm run medir:movil`: CLS de carga ≤ 0,01 a 412 px (con y sin red lenta) y a 360 px sin compuerta; LCP sin limitar red ≤ línea base +10 %; sin advertencias de precarga ociosa en la consola de `/` y `/configurador`.

## 4. Fotos de proyectos diferidas y livianas

- [x] 4.1 RED: nuevo test de presupuesto (`scripts/imagenes-proyectos.test.mjs`): cada `public/project-*.webp` ≤ 80 KB y la suma ≤ 200 KB, con mensaje que nombra el archivo (triangular con una lista ficticia que viola cada límite). Debe fallar hoy por `project-3-esquinas.webp` (135 KB).
- [x] 4.2 GREEN: recomprimir `public/project-3-esquinas.webp` a calidad ~75 manteniendo 1000×703 y la ruta (script puntual con Playwright `canvas.toDataURL('image/webp', q)`; si se versiona, en `scripts/`). Verificar: 4.1 en verde y comparación visual lado a lado en el checkpoint.
- [x] 4.3 RED/GREEN: guard en `scripts/proyectos-guard.test.mjs` que exige en `ProyectoCard` `loading` controlado por la cercanía del panel (`lazy` por defecto) con `width`/`height` presentes; función pura `modoCarga({ cerca, hayObservador })` (sin observador → `eager`) con tests. Implementar la cercanía con un único `IntersectionObserver` (`rootMargin` ~100 % de la pantalla) en el panel. Verificar: tests en verde y `npm run medir:movil` muestra ≤ 70 KB de imágenes en la primera carga y LCP 4G lenta ≤ 1,9 s.

## 5. Barra sin desenfoque en táctil

- [x] 5.1 RED: en `scripts/eva-glass.test.mjs` exigir una regla `@media (hover: none), (pointer: coarse)` con `.eva-nav-glass { backdrop-filter: none; background-color: rgb(5 5 5 / 0.96) }` y verificar contraste ≥ 4.5:1 de violeta claro, papel y gris sobre ese fondo compuesto con blanco (triangular: alfa 0,5 debe fallar). GREEN: agregar la regla en `src/index.css`. Verificar: test en verde y `npm run medir:movil` muestra `DoDrawQuad` durante el scroll ≥ 40 % menor que la línea base.

## 6. Tanque de LCL liviano en táctil

- [x] 6.1 RED/GREEN: en `scripts/lcl.test.mjs` testear `dprAcotado(dpr, { tactil: true })` → 1 y sin opción → comportamiento actual (1–1,5); `intervaloCuadro({ energy, tactil })` → 1000/15 en reposo táctil, 1000/30 en reposo con mouse, 0 con energía; `debePausarPorScroll({ ahora, ultimoScroll, tactil })` → true dentro de 150 ms del último scroll en táctil, false fuera de la ventana o con mouse. Implementar en `src/utils/lcl.js`. Verificar: `node --test scripts/lcl.test.mjs` en verde (safety net previo incluido).
- [x] 6.2 Conectar en `src/hooks/useTanqueLCL.js`: `matchMedia('(hover: none), (pointer: coarse)')` en vivo, escucha `scroll` pasiva solo en táctil, pausa sin pedir rAF y reanudación con `last = null`; liberar la escucha y la media query en la limpieza. RED primero con un guard de código en `scripts/lcl.test.mjs` (escucha `passive: true`, `removeEventListener` en el cleanup). Verificar: tests en verde y `npm run medir:movil` da ≤ 250 ms/s con el panel visible y `Commit` durante el scroll menor que la línea base (−29 %, ver el desvío en design.md); con mouse el líquido se comporta igual que antes.

## 7. Íconos "FC"

- [x] 7.1 RED/GREEN: `src/data/monograma.js` con la geometría de "F" y "C" (polígonos rectos en grilla 32×32) y `monogramaSvg({ radioFondo, margen })`; tests nuevos en `scripts/iconos.test.mjs`: trazo ≥ 4/32, hueco entre letras ≥ 2/32, sombra ≤ 2/32, letras en `EVA_COLORS.violet`, sombra en `EVA_COLORS.orange`, fondo `EVA_COLORS.black`, sin `<text>` ni `<image>`, sin los trazos del glifo. Verificar: tests en verde.
- [x] 7.2 RED/GREEN: `scripts/lib/ico.mjs` con `icoDesdePngs([{ tamaño, png }])`; tests: cabecera `00 00 01 00`, cantidad de entradas, directorio con tamaños 16/32/48 (256 → 0), offsets y longitudes coherentes; error con lista vacía o tamaño > 256. Verificar: tests en verde.
- [x] 7.3 RED: actualizar `scripts/logotipo.test.mjs`: el favicon ya no es el glifo (los tests de igualdad con `logoSvg` pasan a `iconos.test.mjs` contra `monogramaSvg`), el ícono táctil sigue midiendo 180×180, `icon-192.png` mide 192×192 y `favicon.ico` tiene entradas 16/32/48. GREEN: cambiar `scripts/lib/logo-assets.mjs` y `scripts/render-logo-assets.mjs` para generar `favicon.svg`, `favicon.ico`, `icon-192.png` y `apple-touch-icon.png` y reescribir los `?v=` de `index.html`; correr `npm run logo:assets`. Verificar: tests en verde y los cuatro archivos versionados en `public/`.
- [x] 7.4 RED/GREEN: test en `scripts/iconos.test.mjs` que lee `index.html` y exige una sola declaración de cada ícono (SVG, PNG `sizes="192x192"`, `apple-touch-icon`) con `?v=` igual a los primeros 8 hex del SHA-256 del archivo (triangular: un hash viejo falla nombrando el ícono); actualizar el regex de `logotipo.test.mjs` que fijaba `href="/favicon.svg"`. Verificar: tests en verde y `dist/configurador/index.html` trae las mismas URLs.
- [x] 7.5 RED/GREEN: `checkFaviconIco(buffer | null)` en `scripts/lib/deploy-config.mjs` (testeada en `scripts/deploy-config.test.mjs`: falta → error con `favicon.ico`; bytes de PNG → error; ICO válido → []) y llamada desde `scripts/verify-build.mjs`. Verificar: `npm run build && npm run verify:build` en verde, y en rojo si se borra `dist/favicon.ico`.

## 8. Integración y checkpoint visual

- [x] 8.1 Correr `npm run ci` completo (lint + verificadores + tests + build + verify:build) en verde y `npm run medir:movil` cumpliendo todos los presupuestos; anotar en design.md la tabla "después" junto a la línea base.
- [ ] 8.2 Checkpoint visual para el usuario (gobernanza MEDIUM): capturas de la barra a 320, 768, 1024, 1280 y 1440 px (con 5 y con 6 enlaces, menú abierto a 1024); de la home a 412 px antes/después de cargar; de la card de 3-Esquinas antes/después de la recompresión; y del ícono a 16, 32, 48, 180 y 192 px sobre fondo oscuro y claro. Esperar el visto bueno explícito antes del merge.
- [ ] 8.3 Tras el merge y el deploy: verificar `curl -I https://www.facucode.dev/favicon.ico` → tipo ICO (no `text/html`) y recordar al usuario pedir la reindexación de la home en Google Search Console y volver a agregar el acceso directo en el teléfono.
