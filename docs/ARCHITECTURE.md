# Arquitectura

## Monorepo

```text
client/   Vite + React + Babylon + Colyseus SDK
server/   Express + Colyseus + reglas autoritativas
shared/   protocolo, tipos, constantes, validación, matemáticas, estructura, colisiones, lobby, pistas, eventos, espectador y hub del vestíbulo
```

`shared` se compila a `dist` y se consume como workspace. `client` y `server` no se importan entre sí.

## Paquete shared

- `constants.ts`: versión de protocolo, nombre de sala, límites, equipos, cuenta atrás, ritmos, interacción y predicción.
- `types.ts`: entrada de movimiento, opciones de entrada, vistas de jugador, equipo y estado.
- `messages.ts`: nombres y payloads tipados de mensajes cliente-servidor.
- `validation.ts`: esquemas Zod para entradas, nombres, inspección, interacción con el hub y apertura de puertas.
- `clues.ts`: definiciones de pistas, búsqueda por proximidad y comprobación de rango.
- `events.ts`: definiciones de eventos, búsqueda por pista disparadora y evento mortal.
- `hub.ts`: puntos interactivos del vestíbulo, placas de las habitaciones, destinos y contenido del panel.
- `spectator.ts`: selección pura del objetivo de espectador.
- `lobby.ts`: asignación de parejas y condición pura para iniciar la partida.
- `mansion.ts`: zonas, muros, huecos de puerta y utilidades puras de la estructura de la mansión.
- `doors.ts`: definiciones compartidas de puertas, obstáculos de hoja cerrada y búsqueda por proximidad.
- `math.ts`: movimiento planar, normalización, límites, interpolación angular y suavizado.
- `world.ts`: obstáculos AABB de la mansión y resolución de colisiones circle-vs-AABB.
- El servidor aplica `applyMovement` en su tick autoritativo y el cliente usa la misma función para predicción local.
- Ambos pasan `getActiveMansionObstacles(openDoors)` a `applyMovement`, así que la predicción y la autoridad resuelven las mismas colisiones.

## Flujo de red

```text
mensajes lobby:* / match:* -> MatchRoom -> MatchDirector (LOBBY → INTRO → BRIEFING → VOTE → ROOM_INTRO → ROOM_PLAY → ROOM_RESULT → … → FINAL)
input del cliente -> mensaje player:input -> MatchRoom
E cerca de una pista -> mensaje clue:inspect -> MatchRoom
E cerca de un punto del hub -> mensaje hub:interact -> MatchRoom
E cerca de una puerta cerrada -> mensaje door:interact -> MatchRoom
MatchRoom -> mensaje hub:panel solo al solicitante -> HUD del directorio o tablón
MatchRoom -> evento asociado y posible muerte -> estado autoritativo
MatchRoom -> estado autoritativo -> delta patches -> clientes
cliente -> predicción local + corrección -> personaje local
cliente -> interpolación -> personajes remotos
```

- Tick fijo del servidor: 20 Hz.
- Input del cliente: 30 Hz.
- Estado sincronizado mínimo: posición, rotación, nombre, conexión, equipo, listo, vida, modo espectador, objetivo de espectador, causa de muerte, cuenta atrás, pistas por equipo y registro de eventos.
- El servidor valida y normaliza el movimiento; nunca confía en posiciones enviadas por el cliente.
- El cliente predice su movimiento con la misma función pura y corrige si el error supera 0,75 m.
- El input de teclado se convierte a ejes del mundo con la orientación actual de la cámara antes de enviarlo al servidor.

## Colyseus 0.18

- `defineServer`/`defineRoom` en `server/src/app.config.ts`.
- `schema({ ... }, "Nombre")` en `server/src/rooms/schema/MatchState.ts`.
- `MatchRoom` usa `setFixedTimestep` y mensajes declarativos con `validate`.
- El cliente usa `@colyseus/sdk`, `Callbacks.get(room)` y `onDrop`/`onReconnect`/`onLeave`.

## Escena 3D

- Babylon `Engine` + `Scene` + `ArcRotateCamera`.
- Imports específicos de Babylon y side-effects de `Ray`/builders para mantener el bundle bajo control.
- Blockout construido con primitivas y materiales PBR a partir de la estructura compartida de la mansión.
- La planta tiene once zonas: vestíbulo, biblioteca, salón principal, comedor, cocina, pasillo norte, dormitorio, baño, salón de estar, galería y despacho.
- El vestíbulo mide 8×12 unidades y sus tres salidas tienen 3,2 unidades de ancho.
- Los muros exteriores y los tabiques se generan desde `MANSION_WALLS`; los huecos y sus dinteles desde `MANSION_DOORWAYS`.
- Personajes placeholder con cuerpo, cabeza, sombrero, sombra y placa de nombre.
- La cámara sigue al jugador local; los remotos se interpolan.
- Al pulsar `Listo` se bloquea el puntero sobre el canvas: el ratón se oculta y gira la cámara solo en horizontal con su movimiento X; `Esc` libera el cursor y un clic en el canvas durante la partida lo vuelve a capturar.
- El giro horizontal no tiene límite de vueltas; la rueda controla el zoom y el ángulo vertical queda fijo en una vista elevada.
- El control de sensibilidad ajusta la velocidad de giro horizontal de la cámara; el objetivo sigue al jugador a ritmo fijo y el valor por defecto es 35%.
- Los muros y muebles entre la cámara y el jugador se vuelven semitransparentes con un fundido corto.
- Solo la sala activa del jugador mantiene muebles, luces, partículas, marcadores y personajes remotos activos; el resto de habitaciones conservan muros, suelo y techo con las matrices world congeladas.
- `RoomDetailController` clasifica los detalles por `findMansionZone` y detiene el fuego cuando la biblioteca no está activa.
- La mesa, las sillas y la chimenea tienen obstáculos AABB en `shared/world.ts` que coinciden con el blockout.
- El vestíbulo es la primera zona detallada: alfombra, consola y atril del libro de visitas.
- Los muebles del vestíbulo se definen en `shared/props.ts` y se renderizan desde esos mismos datos.
- El vestíbulo se refuerza con puerta principal en `x=-5.5`, ligeramente a la derecha y sin transom azul, consola ampliada, candelabro, marco de alfombra y marcadores de puntos del hub, sin apliques ni sujetaropas de pared.
- El comedor está al oeste del vestíbulo (`x -22..-10`, `z -10..2`), casi el doble que antes, con mesa girada de 4×6, seis sillas en los lados largos, dos bibliotecas, consola TV en la pared izquierda y lámpara, sin apliques ni mueble en la esquina; los datos están en `shared/props.ts` y `shared/world.ts`.
- La sala de juegos combina la mesa de cartas con billar, ajedrez, diana en el lado derecho de la pared del fondo y un mueble porta-dardos; el antiguo espacio del este es el salón de estar con sofás y mesa baja.
- La galería vuelve a sus límites originales (`x 4..10`, `z 0..10`) y conserva la ventana y los cuatro retratos.
- El ala noroeste añade cocina (`x -22..-16`), pasillo norte (`x -16..-13.5`), dormitorio (`x -13.5..-10`, `z 2..7`) y baño (`x -13.5..-10`, `z 7..10`), comunicados con el comedor, la biblioteca y entre sí por puertas con hojas animadas.
- El despacho ocupa la franja este (`x 10..16`, `z 0..10`), con suelo y techo propios, muebles de oficina y acceso desde la galería.
- Los muebles de las habitaciones nuevas viven en `shared/props.ts` y generan obstáculos compartidos desde `shared/world.ts`.
- La televisión de época usa `Television_01` de Poly Haven (CC0, texturas 1K) en `client/public/models/television_01`, escalada a 3× sobre la consola de la pared izquierda del comedor y orientada hacia la mesa con sillas.
- La ventana y la puerta principal tienen huecos visuales recortados en los muros; la ventana está ligeramente a la izquierda del centro para no cruzar el tabique, su marco dorado queda continuo en las cuatro esquinas, muestra un paisaje nocturno desde `client/public/paintings/night-view.png` y las colisiones compartidas siguen siendo sólidas.
- No quedan placas ni sujetaropas de pared: `HUB_DOOR_SIGNS` está vacío y las habitaciones se identifican por los puntos del hub.
- Cada hueco de `MANSION_DOORWAYS` tiene una hoja de madera con marco, paneles y tirador; al acercarse aparece `Abrir puerta: <destino>` y `E` envía `door:interact`, que abre la hoja y retira su obstáculo en ambos lados.
- La pared este muestra cuatro cuadros pixel art distintos: las fuentes SVG editables y sus renders PNG están en `client/public/paintings`, cada cuadro en un plano orientado al interior sin caras duplicadas.
- La mesa de juego queda dentro de la sala de juegos y la chimenea del fondo incluye una pila de troncos, partículas de fuego generadas con una textura procedural y crepitación sintetizada con Web Audio, con volumen según la distancia al jugador.
- La sombra y el anillo de selección del jugador se elevan por encima de las alfombras y marcos del suelo para evitar z-fighting.
- Los marcadores de puntos del hub son emisivos; el HUD bloquea el movimiento mientras el panel está abierto y `Esc` lo cierra.
- `__islandCasesDebug.setCameraAlpha(alpha)` permite girar la cámara desde E2E para verificar el movimiento relativo a la cámara.
- `__islandCasesDebug.setPlayerPosition(x, z)` usa un mensaje DEV-only validado para colocar al jugador en E2E sin depender de temporizadores del navegador.
- El aviso central de muerte se desvanece tras 3,6 s; en espectador queda una insignia compacta con el objetivo.
- El modelo caído se eleva para no atravesar el suelo, mantiene su tamaño original y oculta su sombra y anillo de jugador local.
- Cada pista tiene un marcador emisivo en 3D que desaparece cuando el equipo la registra.

## Colisiones

- Los personajes se modelan como círculos de `PLAYER_RADIUS` y los obstáculos como AABB estáticos.
- `MANSION_OBSTACLES` incluye muebles, muros exteriores y tabiques; `getActiveMansionObstacles` añade las hojas de las puertas aún cerradas.
- `door:interact` valida el id compartido, la distancia y que la puerta siga cerrada; `openDoors` se sincroniza en el estado y el cliente anima cada hoja con bisagras.
- `resolveCollisions` empuja al jugador hacia el lado más cercano o fuera de la cara del AABB más próxima.
- El cliente y el servidor usan el mismo layout, por lo que la predicción local no atraviesa muebles ni tabiques.

## Partida (MatchDirector)

- `server/src/game/MatchDirector.ts` es el núcleo puro de la partida: sin Colyseus, con RNG con semilla, testeable
  con `tick(dt)`. `MatchRoom` solo traduce mensajes y copia su estado al esquema sincronizado.
- **LOBBY**: parejas por orden de llegada; `lobby:join-team` cambia de pareja, `lobby:fill` fija el total de parejas
  (las que faltan se rellenan con bots) y un humano sin pareja recibe un compañero IA. El anfitrión es el primer
  humano conectado; si se desconecta, el rol pasa al siguiente conectado.
- **INTRO**: todos aparecen en la isla y entran en la mansión; termina antes si todos los humanos llegan al vestíbulo.
- **BRIEFING**: el anfitrión explica las reglas (saltable si todos pulsan Enter).
- **VOTE**: cartas con recuento en directo; empate resuelto al azar; una sala no se repite.
- **ROOM_INTRO / ROOM_PLAY / ROOM_RESULT**: teletransporte a la arena de la sala (x = 300 + i·100), juego y
  resumen. Cada sala es una clase `MiniGame` en `server/src/game/games/` con su IA de bots en `bots.ts`.
- **FINAL**: clasificación, momentos destacados y «Jugar otra vez»; a los 60 s vuelve solo al lobby.
- Una pareja queda fuera cuando sus dos miembros mueren; gana la última pareja viva tras 4 salas o antes si solo
  queda una.
- Un humano que se desconecta durante la partida pasa a piloto automático; si abandona, un bot ocupa su lugar.

## Expediente e inspección

- `shared/clues.ts` define cuatro pistas con posición, título y detalle; es la única fuente de definiciones.
- El cliente calcula la pista cercana con `findNearbyClue` y muestra el aviso `E`;
  el servidor vuelve a comprobar el rango con `isClueInRange` antes de aceptar `clue:inspect`.
- Solo se registran pistas durante `PLAYING`; el mensaje se valida con Zod.
- El progreso se guarda por equipo en `TeamState.discoveredClues` y se sincroniza en `MatchState.teams`.
- El HUD muestra el expediente con las pistas registradas; los marcadores 3D desaparecen al registrarlas.

## Vestíbulo como hub

- `shared/hub.ts` define el directorio y el tablón, sus posiciones y los destinos del vestíbulo.
- El cliente calcula el punto cercano con `findNearbyHubInteractable` y muestra el aviso `E`; las pistas tienen prioridad mutua para no mezclar prompts.
- El servidor valida `hub:interact` durante `PLAYING`, exige jugador conectado y vivo, y comprueba la distancia con `isHubInteractableInRange`.
- `hub:panel` se envía solo al jugador solicitante con destinos compartidos, progreso real del equipo y número de eventos; no entra en `MatchState`.
- El panel se cierra con `Esc` o con su botón; mientras está abierto el cliente envía input neutro y no registra pistas.

## Eventos, muerte y espectador

- `shared/events.ts` define los eventos disparados por la primera inspección de cada pista; las pistas quedan como coleccionables de ambientación y ya no matan.
- Las muertes vienen de las salas (`cause` en el evento `fx` del servidor) y disparan cámara lenta, destello y sonido en el cliente.
- El servidor valida `clue:inspect`, registra la pista por equipo y añade el evento al registro solo una vez por partida.
- Un evento mortal fija `alive = false`, guarda la causa y activa `spectating`; no hay respawn.
- `chooseSpectatorTarget` prefiere un compañero de equipo vivo y conectado, y cae a cualquier jugador vivo y conectado.
- El servidor ignora input e inspecciones de jugadores muertos y recalcula espectadores al entrar, salir, desconectarse, reconectarse o reiniciar el lobby.
- El cliente congela al personaje muerto, desactiva su prompt de interacción y mueve la cámara hacia el objetivo de espectador.
- El HUD muestra el último evento, una superposición de muerte y el nombre del jugador observado.

## Dormitorio principal, isla y almacén

- `shared/mansion.ts` añade `master-bedroom` junto al despacho, con puerta `office-bedroom-door`, y `warehouse` al sureste de la isla, con puerta `warehouse-door`.
- `shared/props.ts` define cama grande, armario, cómoda y mesita en el dormitorio principal; estanterías y cajas en el almacén.
- El cliente modela una radio de época sobre la mesita del dormitorio principal.
- `shared/island.ts` define árboles y rocas como obstáculos compartidos; `ROOM_BOUNDS` se ajusta a 39 y la isla mantiene un lóbulo de terreno bajo el almacén.
- `buildTestRoom.ts` crea arena, hierba, agua, caminos anchos en bucle, vegetación densa y el almacén con techo más bajo que la mansión.
- La isla usa instancias de modelos reales de Kenney Nature Kit (CC0) para árboles, rocas, hierba, flores, barro de los caminos, arbustos, tocones, setas, troncos y dos canoas; también usa tablones y una valla del mismo pack para el muelle y el entorno del almacén. Los GLB están en `client/public/models/nature-kit` y la licencia en `client/public/models/nature-kit/License.txt`.
- Los modelos cargados se registran como detalles de la zona `island`, por lo que solo se renderizan cuando el jugador está fuera de la mansión; las formas procedurales de árboles y rocas quedan como respaldo si falla la carga.

## Audio

- `client/game/audio/FireAudio.ts` genera el crepitar de la chimenea con Web Audio y sube su volumen al acercarse.
- `client/game/audio/InteractionAudio.ts` sintetiza el chirrido de puerta y el aviso de pista registrada sin assets ni dependencias nuevas.
- `client/game/audio/AmbientAudio.ts` reproduce una pista ambiental distinta por zona con fundido al cambiar de estancia; arranca tras la primera interacción del usuario.
- Las pistas están en `client/public/audio/music/` y se silencian al disposed del scene.

### Créditos de música

- "Bathed in the Light" — Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0. https://creativecommons.org/licenses/by/4.0/
- "Chill Wave" — Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0. https://creativecommons.org/licenses/by/4.0/
- "Magic Forest" — Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0. https://creativecommons.org/licenses/by/4.0/

## Presentación (cliente)

- `world/buildExterior.ts`: fachada, tejados, chimeneas y pórtico «BLACKWOOD» con faroles; `world/buildSky.ts`:
  cúpula de cielo con estrellas y luna.
- `characters/avatarLoader.ts`: carga una vez el GLB de Quaternius y crea una instancia animada por jugador
  (Idle/Walk/Run/Death), con traje y corbata teñidos por pareja; si falla, `CharacterView` usa el cuerpo procedural.
- `arenas/`: una arena por sala, creada al verla por primera vez; `ArenaManager` decide cuál se ve y sus límites
  de cámara.
- `scenes/CameraRig.ts`: cámara en tercera persona con límites por habitación y arena para no atravesar paredes.
- `fx/Effects.ts`: sacudida, destellos, cámara lenta y partículas; `audio/Sfx.ts`: efectos sintetizados.

## Estado y pendientes

Ver [NOTES.md](../NOTES.md): decisiones, las seis salas, estado por fase y lista priorizada de pendientes.
