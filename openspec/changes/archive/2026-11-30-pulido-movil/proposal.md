# Proposal: pulido-movil

## Why

El sitio tiene tres problemas visibles fuera del escritorio grande: (1) la barra de navegación se desborda desde 768 px (a 768–1209 px el CTA "Hablemos" queda fuera de pantalla, y a 320 px sobra 1 px); (2) en teléfono "se traba al cargar cosas": medido con emulación móvil y CPU 4x hay un salto de layout de 0,237 de CLS al cargar, el panel de proyectos ocupa el 61 % del hilo principal mientras está a la vista y la barra con `backdrop-filter` duplica el costo de composición en cada cuadro de scroll; y (3) el favicon todavía es el glifo amarillo/rojo, que no representa la estética violeta/naranja actual, y Google sigue mostrando el viejo "FC" verde neón porque `/favicon.ico` no existe (el rewrite de la SPA responde `index.html` con 200) y no hay un ícono PNG de 48 px o más.

## What Changes

- **Barra sin desbordes (bug):** los enlaces de sección de escritorio pasan del corte `md` (768 px) a `xl` (1280 px); por debajo se usa el menú. Desde 1280 px los enlaces se compactan y el CTA "Hablemos" se oculta (el enlace "Contáctame" apunta al mismo destino). Por debajo de 360 px los CTA reducen su relleno. Criterio: ningún desborde horizontal de la barra entre 320 y 1440 px, con 5 o 6 enlaces (con Testimonios cargados).
- **Rendimiento en teléfono** (línea base medida en design.md):
  - Precarga de JetBrains Mono: elimina el salto de 0,237 de CLS causado por el cambio de fuente mono en el hero y la barra.
  - Fotos de proyectos con carga diferida y la foto más pesada (`project-3-esquinas.webp`, 135 KB) recomprimida: las imágenes de la primera carga bajan de 303 KB a ~57 KB y el LCP en 4G lento de ~2,7 s a ~1,7 s.
  - Barra sin `backdrop-filter` en dispositivos táctiles: fondo negro casi opaco; −57 % de costo de dibujo del compositor durante el scroll.
  - Tanque de LCL más liviano en táctil: densidad de píxeles 1, ondulación ambiental a 15 cuadros por segundo y pausa durante el scroll.
  - Script de medición reproducible (`npm run medir:movil`) con presupuestos verificables.
- **Nuevo ícono "FC":** favicon SVG, `favicon.ico` real (16/32/48), `icon-192.png` y `apple-touch-icon.png` con las letras "FC" en violeta primario (`#9B5CF0`) con sombra dura naranja (`#FF7A1A`) sobre negro (`#050505`), generados por script desde una única definición vectorial. Los enlaces de íconos llevan `?v=<hash>` para invalidar cachés. Guarda de build: `dist/favicon.ico` existe y es un ICO.
- El glifo Eva NO cambia en la barra, la compuerta ni la imagen para compartir.

**Cachés del ícono viejo:** el "FC" verde neón (commit f09cf90) que el usuario sigue viendo viene de cachés: la del navegador (lo resuelve `?v=`), los accesos directos ya agregados a la pantalla de inicio (hay que quitarlos y volver a agregarlos) y la de Google, que pide `/favicon.ico`. Después del deploy, **el usuario tiene que pedir la reindexación de la home en Google Search Console** (Inspección de URL → Solicitar indexación); Google puede tardar días o semanas en actualizar el favicon del buscador.

**Fuera de alcance:** testimonios reales, cambios en la compuerta de entrada, limpieza de precios/KB.

## Capabilities

### New Capabilities
- `iconos-del-sitio`: los íconos que representan al sitio fuera de la página (pestaña, buscadores, pantalla de inicio): el monograma "FC", sus formatos y tamaños, su generación reproducible y la invalidación de cachés.

### Modified Capabilities
- `navegacion-del-sitio`: nuevo requisito de barra sin desbordes en ningún ancho; la legibilidad del fondo cambia para que la barra no use desenfoque en táctil.
- `seccion-de-proyectos`: el ciclo de vida del líquido se aligera en táctil (pausa durante el scroll, tasa ambiental reducida); las fotos de las cards se cargan de forma diferida y con presupuesto de peso.
- `sistema-visual`: la precarga cubre las dos fuentes del primer render (serif y mono); nuevo requisito de primer render sin saltos de layout.
- `logotipo`: el favicon y el ícono táctil dejan de derivarse del glifo (pasan a `iconos-del-sitio`).
- `metadatos-por-ruta`: cada página pública declara los íconos con su versión para invalidar cachés.

## Impact

- Código: `src/components/SiteNav.jsx`, `src/components/NavBrand.jsx`, `src/utils/siteNav.js`, `src/index.css`, `src/hooks/useTanqueLCL.js`, `src/utils/lcl.js`, `src/components/proyectos/ProyectoCard.jsx`, `index.html`, `scripts/lib/font-preload.mjs`, `scripts/lib/logo-assets.mjs`, `scripts/render-logo-assets.mjs`, `scripts/verify-build.mjs`, nueva definición `src/data/monograma.js`, nuevo `scripts/medir-movil.mjs`.
- Recursos: `public/favicon.svg`, `public/apple-touch-icon.png`, nuevos `public/favicon.ico` y `public/icon-192.png`, `public/project-3-esquinas.webp` recomprimida.
- Tests: nuevos guards y tests puros (barra, LCL, fuentes, imágenes, íconos); se actualizan los de `logotipo.test.mjs` y `font-preload.test.mjs` que fijaban el comportamiento anterior.
- Sin dependencias nuevas (Playwright ya es devDependency). Sin cambios en la CSP ni en `vercel.json` (un archivo estático tiene prioridad sobre el rewrite).
- Post-deploy manual: pedir reindexación en Google Search Console.
