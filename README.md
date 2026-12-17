# Island Cases

Juego 3D multijugador de supervivencia en la mansión Blackwood, una isla de 1954. De 1 a 20 jugadores en
parejas: un anfitrión enmascarado explica las reglas, se vota la sala, se juegan 4 de las 6 pruebas y solo una
pareja sale viva. Si juegas solo, la IA completa tu pareja y el resto de la partida.

**Juega online:** https://proyecto-juego-ia-island-cases-clie.vercel.app/

## Cómo jugar (una sola orden)

Requisitos: Node.js 24+ y npm 11+ (Windows, macOS o Linux).

```bash
npm install
npm run build
npm start
```

Abre **http://localhost:2567** y pulsa «Jugar». El servidor sirve el juego y el multijugador en el mismo puerto.

- **Solo**: pulsa «Estoy listo» y «Empezar partida». La IA forma tu pareja y rellena el resto de parejas
  (ajustable con − / +).
- **Con amigos en la misma red**: los demás abren `http://IP_DE_TU_EQUIPO:2567`. Al entrar se emparejan solos;
  pueden cambiar de pareja con «Unirse». El primero en entrar es el anfitrión y empieza la partida cuando todos
  están listos.
- Partida completa: 10–20 minutos según cuánto exploréis antes de entrar.

Para averiguar tu IP: `ipconfig getifaddr en0` (macOS), `hostname -I` (Linux) o `ipconfig` (Windows). Si el
cortafuegos pregunta, permite Node.js.

## Controles

| Tecla           | Acción                                             |
| --------------- | -------------------------------------------------- |
| `WASD`          | Moverse                                            |
| Ratón           | Mirar (clic en el juego para capturar el ratón)    |
| Rueda           | Acercar / alejar la cámara                         |
| `Espacio`       | Saltar                                             |
| `E`             | Acción (empujar, quitar la carta, puertas, pistas) |
| `Tab`           | Marcador                                           |
| `1`–`6`         | Votar sala                                         |
| `Enter`         | Saltar la explicación del anfitrión                |
| `Q` / `E` / `F` | Espectador: anterior / siguiente / cámara libre    |
| `Esc`           | Menú (sensibilidad, volumen, salir)                |

## Las seis salas

| Carta | Sala                 | Cómo se sobrevive                                                                 |
| ----- | -------------------- | --------------------------------------------------------------------------------- |
| ♠     | La Última Baldosa    | Las baldosas parpadean en rojo y caen al vacío. Sigue en pie hasta el final.      |
| ♣     | El Retrato Observa   | Cruza la galería; si te mueves cuando el retrato mira, mueres.                    |
| ♦     | Memoria de Palos     | Memoriza los palos y colócate en el que pide el anfitrión.                        |
| ♥     | Las Agujas del Reloj | Salta las agujas. Si te golpean, tu pareja puede reanimarte.                      |
| ♠     | El Trono             | Rey de la colina sobre el vacío. Empuja (E) a los rivales; cae la mitad de abajo. |
| ♥     | La Carta Negra       | Patata caliente: pásala tocando a otro; tu pareja puede quitártela (E).           |

Una pareja queda fuera cuando caen sus dos miembros. Los eliminados pasan a espectador.

## Desarrollo

```bash
npm install
npm run dev
```

- Cliente con recarga en caliente: http://localhost:5173
- Servidor: http://localhost:2567 · Health: http://localhost:2567/health

Opciones de desarrollo del servidor (variables de entorno, ignoradas en producción):

- `SPAWN_IN_MANSION=1`: los jugadores del lobby aparecen dentro del vestíbulo.
- `FORCE_GAME=red-light,throne`: fuerza el orden de las salas.
- `MATCH_TIME_SCALE=0.3`: acorta todos los temporizadores.

Ejemplo: `SPAWN_IN_MANSION=1 FORCE_GAME=throne npm run dev`.

## Calidad

```bash
npm run build
npm run lint
npm run typecheck
npm test
npm run check:boundaries
npm run format:check
npx playwright install chromium
npm run test:e2e
```

El E2E abre dos navegadores, forma una pareja, vota, juega «El Retrato Observa», muere, mira como espectador,
llega a la pantalla final y vuelve al lobby, sin errores de consola.

## Documentación

- [Notas del pase premium: decisiones, salas y estado](NOTES.md)
- [Créditos de modelos, música y fuentes](CREDITS.md)
- [Instalación](docs/INSTALL.md) · [Ejecución y LAN](docs/RUNNING.md) · [Arquitectura](docs/ARCHITECTURE.md)
