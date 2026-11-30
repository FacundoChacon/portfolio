# Spec Delta: seccion-de-proyectos

## MODIFIED Requirements

### Requirement: Ciclo de vida de la animación

El líquido SHALL usar un único bucle de animación, que SHALL correr mientras el panel está a la vista, la pestaña visible y sin movimiento reducido (con una tasa de cuadros reducida cuando solo hay ondulación ambiental), SHALL detenerse cuando la pestaña está oculta o el panel está fuera de pantalla, y SHALL reanudarse sin saltos acumulados. Al desmontarse la sección o pasar al cuadro estático de movimiento reducido, SHALL liberar sus bucles, observadores y escuchas. En dispositivos táctiles el líquido SHALL pausar el dibujo mientras la página se desplaza, reanudarlo sin saltos al terminar el desplazamiento, limitar la ondulación ambiental a ~15 cuadros por segundo y dibujar a densidad de píxeles 1.

#### Scenario: Sección fuera de pantalla
- **WHEN** el visitante scrollea hasta la sección de contacto
- **THEN** el líquido deja de pedir cuadros de animación

#### Scenario: Pestaña oculta y regreso
- **WHEN** el visitante cambia de pestaña con el líquido ondulando y vuelve después de unos segundos
- **THEN** el bucle estuvo detenido y el líquido continúa desde donde estaba, sin saltar ni acumular ondas

#### Scenario: Liberación al pasar al respaldo
- **WHEN** el líquido pasa a su cuadro estático (por activar movimiento reducido) o la sección se desmonta
- **THEN** no quedan bucles de animación, observadores ni escuchas del líquido activos

#### Scenario: Reposo sin cuadros
- **WHEN** el visitante deja de mover el cursor y las ondas se calman, con el panel a la vista
- **THEN** el líquido sigue respirando con un único bucle de tasa reducida (no más de ~30 cuadros por segundo) y vuelve a la tasa completa solo cuando una interacción lo excita

#### Scenario: Scroll en teléfono
- **WHEN** en un dispositivo táctil el visitante desplaza la página con el panel a la vista
- **THEN** el líquido no dibuja cuadros mientras dura el desplazamiento y retoma la ondulación al detenerse, sin saltos

#### Scenario: Costo en reposo en teléfono
- **WHEN** se mide la home emulando un teléfono con CPU 4x más lenta y el panel a la vista durante 5 s
- **THEN** el hilo principal está ocupado como máximo 250 ms por segundo (línea base: 613 ms por segundo)

## ADDED Requirements

### Requirement: Fotos de proyectos livianas y diferidas
Las fotos de las cards SHALL cargarse de forma diferida (solo al acercarse a la pantalla), conservando sus dimensiones declaradas para no producir saltos de layout. Cada foto de proyecto SHALL pesar como máximo 80 KB y el conjunto como máximo 200 KB, sin cambiar la imagen que muestra cada card.

#### Scenario: Primera carga en teléfono
- **WHEN** se carga `/` en un teléfono y la sección Proyectos está fuera de pantalla
- **THEN** no se descarga ninguna foto de proyecto hasta que el visitante se acerca a la sección

#### Scenario: Presupuesto de peso
- **WHEN** se validan los archivos de las fotos de proyectos
- **THEN** ninguno supera 80 KB y la suma no supera 200 KB; si alguno lo supera, la verificación falla nombrando el archivo

#### Scenario: Sin saltos al aparecer
- **WHEN** una foto diferida termina de cargar
- **THEN** la card no cambia de alto ni desplaza el contenido
