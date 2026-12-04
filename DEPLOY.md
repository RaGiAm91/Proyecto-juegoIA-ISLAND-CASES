# Deploy: share the game with a free Cloudflare link

**Start:** `npm run share`
**Stop:** `Ctrl+C` in the same terminal (stops the game server and the tunnel together)

Free Cloudflare Quick Tunnel: no account, no login, no DNS, no payment. Nothing is saved in Cloudflare.

## What `npm run share` does

1. Checks that `cloudflared` is installed. If not, it prints the install command and stops:
   - Mac: `brew install cloudflared`
   - Windows: `winget install Cloudflare.cloudflared`
2. Builds `shared`, `server` and `client` only if the sources are newer than the build.
3. Starts the game server on `http://localhost:2567` (it also serves the built client).
4. Runs `cloudflared tunnel --url http://localhost:2567` and prints the `https://….trycloudflare.com`
   link in a box. Send that link to the players.

The client connects to the same origin it was opened from: `wss://` through the tunnel, `ws://` on
`localhost:2567` or the LAN. In `npm run dev` (Vite on 5173) it still connects to port 2567.

## Notes

- Stop `npm run dev` / `npm start` first: the script refuses to start if port 2567 is busy.
  `PORT=2600 npm run share` uses another port.
- The link changes every time you start it and dies when you press `Ctrl+C`.
- If your own machine says the link does not exist in the first seconds, wait ~30 s or open it on
  another device: the macOS DNS cache can remember the name before Cloudflare publishes it.
- If `~/.cloudflared/config.yml` exists (from a named tunnel), quick tunnels can refuse to start; rename it
  while sharing.
- Quick tunnels are for testing and playtests (Cloudflare gives no uptime guarantee).
