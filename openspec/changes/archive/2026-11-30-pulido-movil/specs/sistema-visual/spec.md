# Spec Delta: sistema-visual

## MODIFIED Requirements

### Requirement: Precarga de la fuente principal

El HTML de cada página pública SHALL precargar los archivos de las fuentes del primer render (la serif de títulos y la mono de etiquetas) como fuentes `woff2` del propio origen, con ruta absoluta y modo CORS anónimo, sin manejadores de eventos inline.

#### Scenario: Precarga presente en cada página
- **WHEN** se inspecciona el HTML servido de `/` y de `/configurador`
- **THEN** cada uno contiene una precarga `as="font"` `type="font/woff2"` con `crossorigin` para la serif de títulos y otra para la mono, cuyos `href` son rutas absolutas a archivos existentes del propio origen

#### Scenario: Sin advertencia de precarga ociosa
- **WHEN** la home o el configurador terminan de cargar en un navegador real
- **THEN** la consola no advierte que alguna fuente precargada no se usó

### Requirement: Colores del logotipo fuera de la jerarquía
El sistema SHALL definir en un único lugar los dos colores del logotipo (relleno amarillo y filo rojo anaranjado), separados de la paleta de roles. NO SHALL generar utilidades de color propias, SHALL llegar a los estilos solo como variables del logotipo y NO SHALL contar en la jerarquía de roles. El relleno SHALL alcanzar ≥ 4.5:1 y el filo ≥ 3:1 contra los fondos negro y de panel.

#### Scenario: Cambio de un color del logotipo
- **WHEN** se cambia el color de relleno o de filo en su definición central y se regeneran los recursos derivados
- **THEN** el glifo de la barra, de la compuerta y de la imagen para compartir cambia de color sin tocar ningún componente ni hoja de estilos, y los íconos del sitio (que usan el monograma "FC") no cambian

#### Scenario: Regresión de contraste del logotipo
- **WHEN** un color del logotipo cambia y queda por debajo de su umbral contra el fondo negro o el de panel
- **THEN** la verificación automática falla nombrando el color, el fondo y el contraste obtenido

#### Scenario: Logotipo fuera del conteo de la jerarquía
- **WHEN** se cuentan los usos en reposo de primario, secundario y terciario
- **THEN** los colores del logotipo no suman a ningún rol y la jerarquía violeta > naranja > verde agua se mantiene

#### Scenario: Color del logotipo escrito a mano en un componente
- **WHEN** un componente o una hoja de estilos usa el hex de un color del logotipo en lugar de su variable
- **THEN** la verificación automática falla nombrando el archivo

## ADDED Requirements

### Requirement: Primer render sin saltos de layout
La carga de la home en un teléfono NO SHALL producir saltos de layout por el cambio de fuentes ni por imágenes sin dimensiones: el CLS acumulado durante la carga SHALL ser como máximo 0,01, con o sin la compuerta de entrada, y la carga NO SHALL empeorar el LCP en más de un 10 % respecto de la línea base medida.

#### Scenario: Teléfono con red lenta
- **WHEN** se carga `/` emulando un teléfono de 412 px de ancho con CPU 4x más lenta y red 4G lenta
- **THEN** el CLS medido es ≤ 0,01 y el LCP no supera en más de un 10 % al de la línea base

#### Scenario: Visita repetida sin compuerta
- **WHEN** se carga `/` en la misma sesión (la compuerta ya se vio) a 360 px de ancho
- **THEN** el hero no se desplaza al terminar de cargar las fuentes
