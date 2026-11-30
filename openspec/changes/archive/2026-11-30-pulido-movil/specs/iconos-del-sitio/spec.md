# Spec Delta: iconos-del-sitio

## Purpose

Define los íconos que representan a facucode.dev fuera de la página (pestaña del navegador, resultados de buscadores y pantalla de inicio del teléfono): el monograma "FC", sus formatos y tamaños, su generación reproducible desde una única definición y la invalidación de cachés cuando cambian.

## ADDED Requirements

### Requirement: Monograma FC con la estética vigente
Los íconos del sitio SHALL mostrar las letras "FC" en el violeta primario del sistema visual, con una sombra dura naranja (color secundario) desplazada hacia abajo y a la derecha, sin desenfoque, sobre el fondo negro del sistema. NO SHALL mostrar el glifo Eva, el amarillo/rojo del logotipo ni el verde neón del favicon anterior.

#### Scenario: Pestaña del navegador
- **WHEN** se abre cualquier página pública
- **THEN** la pestaña muestra "FC" en violeta con su sombra naranja sobre un cuadrado negro, y no el glifo amarillo ni el "FC" verde anterior

#### Scenario: Colores del sistema
- **WHEN** se inspecciona el SVG del favicon
- **THEN** las letras usan el color del rol primario, la sombra el del rol secundario y el fondo el negro del sistema, tomados de la misma fuente de colores que el resto del sitio

#### Scenario: Pestaña con tema claro
- **WHEN** el navegador muestra la pestaña sobre un fondo claro
- **THEN** el monograma conserva su fondo negro propio y sigue siendo distinguible

### Requirement: Legible en tamaños chicos
El monograma SHALL distinguirse como "F" y "C" separadas a 16×16 y 32×32 píxeles: cada trazo SHALL medir al menos 1/8 del lado del ícono, el hueco entre las letras al menos 1/16 y la sombra NO SHALL superar 1/16 del lado.

#### Scenario: Proporciones verificadas
- **WHEN** se valida la definición del monograma
- **THEN** el grosor de trazo, el hueco entre letras y el desplazamiento de la sombra cumplen esos mínimos y máximos

#### Scenario: Revisión visual a 16 y 32 píxeles
- **WHEN** se renderiza el favicon a 16×16 y a 32×32
- **THEN** se leen dos letras separadas, sin que la sombra las empaste

### Requirement: Formatos y tamaños publicados
El sitio SHALL publicar el monograma como favicon SVG, como `favicon.ico` con imágenes de 16, 32 y 48 píxeles, como PNG de 192×192 y como ícono táctil PNG de 180×180, todos cuadrados.

#### Scenario: Archivos presentes y válidos
- **WHEN** se validan los recursos públicos
- **THEN** existen `favicon.svg`, `favicon.ico` (con entradas de 16, 32 y 48 px), `icon-192.png` de 192×192 y `apple-touch-icon.png` de 180×180

#### Scenario: Ícono táctil sin transparencia
- **WHEN** se agrega el sitio a la pantalla de inicio de un teléfono
- **THEN** el ícono muestra el monograma sobre fondo negro opaco, con margen suficiente para que el redondeo del sistema no corte las letras

### Requirement: Favicon clásico servido como archivo real
La ruta `/favicon.ico` SHALL responder el archivo ICO del monograma y no el documento de la aplicación. La verificación del build SHALL fallar si el build no contiene ese archivo o si no comienza con la firma de un ICO.

#### Scenario: Buscador que pide /favicon.ico
- **WHEN** un rastreador pide `https://www.facucode.dev/favicon.ico`
- **THEN** recibe un archivo ICO con el monograma, no HTML

#### Scenario: Build sin favicon.ico
- **WHEN** el build no contiene `favicon.ico`, o su contenido no empieza con los bytes `00 00 01 00`
- **THEN** la verificación del build falla nombrando `favicon.ico`

### Requirement: Generación reproducible desde una única definición
Todos los íconos SHALL generarse con un comando del proyecto a partir de una única definición vectorial del monograma, sin texto que dependa de fuentes instaladas ni imágenes rasterizadas embebidas. La verificación automática SHALL fallar si el favicon SVG publicado no coincide con lo que produce esa definición.

#### Scenario: Regenerar los íconos
- **WHEN** se corre el comando de generación de íconos
- **THEN** se reescriben el favicon SVG, el ICO, el PNG de 192 y el ícono táctil desde la misma definición

#### Scenario: Favicon desincronizado
- **WHEN** el favicon SVG publicado no coincide con el que produce la definición
- **THEN** la verificación automática falla nombrando `public/favicon.svg`

#### Scenario: Sin fuentes ni raster
- **WHEN** se inspecciona el favicon SVG
- **THEN** solo contiene trazados vectoriales, sin elementos de texto ni imágenes
