# Spec Delta: navegacion-del-sitio

## ADDED Requirements

### Requirement: Barra sin desbordes en ningún ancho
En cualquier ancho de pantalla entre 320 y 1440 px, todos los elementos de la barra SHALL quedar dentro de su caja de contenido y dentro de la pantalla, sin desplazamiento horizontal ni controles cortados, tanto con 5 enlaces de sección como con 6 (Testimonios cargados). Los enlaces de sección SHALL mostrarse en la barra solo desde 1280 px; en anchos menores SHALL estar en el menú desplegable.

#### Scenario: Tablet a 768 px
- **WHEN** la home se muestra a 768, 820, 900 o 1024 px de ancho
- **THEN** la barra muestra la marca, los CTA visibles y el botón de menú, todos dentro de la pantalla, y ningún enlace de sección queda cortado

#### Scenario: Barrido de anchos
- **WHEN** se recorre cada ancho de 320 a 1440 px
- **THEN** en ninguno el contenido de la barra excede su caja ni el borde derecho de la pantalla

#### Scenario: Seis enlaces en escritorio
- **WHEN** hay testimonios cargados y la home se muestra a 1280 px de ancho
- **THEN** los seis enlaces de sección, la marca y los CTA de escritorio entran en la barra sin desbordar

#### Scenario: Teléfono angosto
- **WHEN** la home se muestra a 320 px de ancho
- **THEN** la marca, los CTA visibles y el botón de menú entran completos en la barra

#### Scenario: Contacto desde escritorio
- **WHEN** la barra muestra los enlaces de sección (desde 1280 px)
- **THEN** el destino de contacto sigue accesible desde la barra mediante el enlace "Contáctame", aunque el CTA "Hablemos" no se muestre

## MODIFIED Requirements

### Requirement: Legibilidad del fondo translúcido

La barra SHALL usar un fondo negro translúcido con desenfoque del contenido que pasa por detrás, con la opacidad suficiente para que sus textos cumplan el contraste declarado por la paleta del sistema aun sobre el contenido más claro del sitio. Si el navegador no soporta desenfoque de fondo, la barra SHALL usar un fondo negro opaco. En dispositivos táctiles (sin hover o con puntero grueso) la barra NO SHALL usar desenfoque de fondo, para no recomponer el desenfoque en cada cuadro de scroll, y SHALL usar un fondo negro casi opaco con el mismo contraste.

#### Scenario: Contenido claro detrás de la barra
- **WHEN** pasa por detrás de la barra la zona más clara posible del sitio (blanco)
- **THEN** los textos violeta claro, papel y gris de la barra mantienen al menos 4.5:1 contra el fondo resultante

#### Scenario: Navegador sin desenfoque de fondo
- **WHEN** el navegador no soporta `backdrop-filter`
- **THEN** la barra se muestra con fondo negro opaco y el mismo contraste que sobre el fondo principal

#### Scenario: Teléfono táctil
- **WHEN** la home se muestra en un dispositivo táctil y el visitante hace scroll
- **THEN** la barra no aplica desenfoque de fondo y sus textos mantienen al menos 4.5:1 sobre el contenido más claro que pase por detrás
