# Ejecución

## Desarrollo local

```bash
npm run dev
```

- Vite: http://localhost:5173
- Colyseus/Express: http://localhost:2567
- Health check: http://localhost:2567/health

`npm run dev` compila primero `shared`, luego arranca el compilador en watch, el servidor con `tsx watch` y el cliente con Vite.

## Prueba de dos jugadores

1. Abrir http://localhost:5173 en dos pestañas o navegadores y entrar con nombres distintos.
2. Comprobar que ambos aparecen en la misma pareja del lobby.
3. El anfitrión baja las parejas a 2, ambos pulsan «Estoy listo» y el anfitrión pulsa «Empezar partida».
4. En la llegada a la isla, entrar por el pórtico «BLACKWOOD» hasta el vestíbulo.
5. Escuchar o saltar (Enter) la explicación del anfitrión.
6. Votar una sala con 1–6 y comprobar el recuento en directo.
7. Jugar la sala; al caer, comprobar la pantalla de eliminado y la cámara de espectador (Q/E/F).
8. Comprobar la pantalla final con la pareja ganadora y «Jugar otra vez».

La misma prueba está automatizada con Playwright:

```bash
npx playwright install chromium
npm run test:e2e
```

Playwright arranca ambos servicios con `MATCH_TIME_SCALE=0.3` y `FORCE_GAME=red-light`, abre dos contextos aislados y recorre lobby, explicación, votación, sala, muerte, espectador, pantalla final y vuelta al lobby.

## LAN

1. Ejecutar `npm run dev` en el equipo servidor.
2. Averiguar la IPv4 local:

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' } | Select-Object IPAddress, InterfaceAlias
```

3. Abrir `http://IP_DEL_SERVIDOR:5173` desde el otro equipo.
4. Permitir Node.js en el firewall de Windows si se solicita.

El cliente usa por defecto `http://IP_DEL_SERVIDOR:2567` para Colyseus. Si se necesita otro servidor, crear `.env` en la raíz con `VITE_SERVER_URL=http://IP:2567`.

## Producción local

```bash
npm run build
npm start
```

El servidor sirve en http://localhost:2567 la API, Colyseus y el cliente compilado de `client/dist`. En LAN,
los demás abren `http://IP_DEL_SERVIDOR:2567`.

## Túnel público temporal

Con `cloudflared` instalado:

```bash
cloudflared tunnel --url http://localhost:2567
```

Es una URL temporal, sin SLA. No se garantiza disponibilidad para la competición.
