# Spec Delta: logotipo

## MODIFIED Requirements

### Requirement: Geometría única del glifo
El glifo SHALL definirse en un único lugar versionado como trazos vectoriales dibujados a mano, sin imágenes rasterizadas embebidas. Cada lugar del sitio que lo muestra (barra, compuerta de entrada e imagen para compartir) SHALL obtener su forma de esa definición, de modo que cambiar un trazo cambie todas sus apariciones. Los íconos del sitio (favicon e íconos PNG) NO muestran el glifo: los define la capacidad `iconos-del-sitio`.

#### Scenario: Cambio de un trazo
- **WHEN** se modifica un trazo en la definición única del glifo y se regeneran los recursos derivados
- **THEN** la barra, la compuerta de entrada y la imagen para compartir muestran el trazo nuevo sin editar cada uso a mano

#### Scenario: Sin raster embebido
- **WHEN** se inspecciona la definición del glifo o cualquiera de sus SVG derivados
- **THEN** solo contiene trazados vectoriales y no referencia ni incrusta imágenes rasterizadas

#### Scenario: Recurso desincronizado
- **WHEN** un recurso publicado derivado del glifo no coincide con lo que produce la definición única
- **THEN** la verificación automática falla nombrando el archivo desincronizado

#### Scenario: Glifo fuera de los íconos
- **WHEN** se inspecciona el favicon publicado
- **THEN** no contiene los trazos del glifo

## REMOVED Requirements

### Requirement: Favicon con la variante simple
**Reason**: El favicon y el ícono táctil pasan a mostrar el monograma "FC" con la estética violeta/naranja vigente, en lugar de la variante simple del glifo amarillo/rojo.
**Migration**: Los requisitos de favicon, `favicon.ico`, ícono PNG de 192 y ícono táctil viven en `iconos-del-sitio`; su declaración versionada en cada página vive en `metadatos-por-ruta`. La variante simple del glifo se conserva para la barra (`NavBrand`).
