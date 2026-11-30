# Spec Delta: metadatos-por-ruta

## ADDED Requirements

### Requirement: Íconos declarados y versionados en cada página
El documento de cada página pública SHALL declarar el favicon SVG, el ícono PNG de 192×192 (con su tipo y tamaño) y el ícono táctil, cada uno exactamente una vez y con un parámetro de versión `?v=` derivado del contenido del archivo, igual en todas las páginas, para que los navegadores descarten la copia vieja cuando el ícono cambia.

#### Scenario: Declaraciones presentes
- **WHEN** se inspecciona el HTML servido de `/` y de `/configurador`
- **THEN** cada uno declara una vez `rel="icon"` SVG, una vez `rel="icon"` PNG con `sizes="192x192"` y una vez `rel="apple-touch-icon"`, todos con `?v=`

#### Scenario: Versión ligada al contenido
- **WHEN** se regenera un ícono y su contenido cambia pero el `?v=` de los documentos no se actualiza
- **THEN** la verificación automática falla nombrando el ícono cuya versión quedó vieja

#### Scenario: Misma versión en todas las páginas
- **WHEN** se comparan los documentos de `/` y de `/configurador`
- **THEN** las URLs de los íconos son idénticas
