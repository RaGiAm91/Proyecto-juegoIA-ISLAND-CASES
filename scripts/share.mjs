import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.PORT || 2567);
const LOCAL_URL = `http://localhost:${PORT}`;
const TUNNEL_PATTERN = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/;
const isWindows = process.platform === "win32";

function installHint() {
  if (process.platform === "darwin") return "brew install cloudflared";
  if (isWindows) return "winget install Cloudflare.cloudflared";
  return "https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/";
}

function hasCloudflared() {
  const result = spawnSync("cloudflared", ["--version"], { stdio: "ignore", shell: isWindows });
  return result.status === 0;
}

function newest(path) {
  if (!existsSync(path)) return 0;
  const info = statSync(path);
  if (!info.isDirectory()) return info.mtimeMs;
  let latest = info.mtimeMs;
  for (const entry of readdirSync(path)) {
    if (entry === "node_modules" || entry === "dist") continue;
    latest = Math.max(latest, newest(join(path, entry)));
  }
  return latest;
}

function needsBuild() {
  const outputs = [
    join(ROOT, "shared/dist/index.js"),
    join(ROOT, "server/dist/index.js"),
    join(ROOT, "client/dist/index.html"),
  ];
  if (outputs.some((file) => !existsSync(file))) return true;
  const built = Math.min(...outputs.map((file) => statSync(file).mtimeMs));
  const sources = ["shared/src", "server/src", "client/src", "client/public", "client/index.html"];
  return sources.some((source) => newest(join(ROOT, source)) > built);
}

async function healthy() {
  try {
    const response = await fetch(`${LOCAL_URL}/health`);
    return response.ok;
  } catch {
    return false;
  }
}

function box(lines) {
  const width = Math.max(...lines.map((line) => line.length)) + 4;
  const edge = "═".repeat(width);
  const body = lines.map((line) => `║  ${line.padEnd(width - 4)}  ║`);
  return [`╔${edge}╗`, ...body, `╚${edge}╝`].join("\n");
}

const children = [];

function stopAll(code = 0) {
  for (const child of children) {
    if (child.exitCode === null) child.kill("SIGTERM");
  }
  process.exit(code);
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

if (!hasCloudflared()) {
  console.error("\ncloudflared is not installed. Install it with:\n");
  console.error(`    ${installHint()}\n`);
  console.error("Then run `npm run share` again. No Cloudflare account is needed.\n");
  process.exit(1);
}

if (await healthy()) {
  console.error(
    `\nPort ${PORT} is already in use. Stop the other server (npm run dev / npm start) first.\n`,
  );
  process.exit(1);
}

if (needsBuild()) {
  console.log("Building shared, server and client...");
  const build = spawnSync("npm", ["run", "build"], {
    cwd: ROOT,
    stdio: "inherit",
    shell: isWindows,
  });
  if (build.status !== 0) process.exit(build.status ?? 1);
} else {
  console.log("Build is up to date.");
}

console.log(`Starting the game server on ${LOCAL_URL} ...`);
const server = spawn("node", ["dist/index.js"], {
  cwd: join(ROOT, "server"),
  stdio: ["ignore", "inherit", "inherit"],
  env: { ...process.env, NODE_ENV: "production", PORT: String(PORT) },
});
children.push(server);
server.on("exit", (code) => {
  console.error(`Game server stopped (code ${code}).`);
  stopAll(code ?? 1);
});

const deadline = Date.now() + 30_000;
while (!(await healthy())) {
  if (Date.now() > deadline) {
    console.error("The game server did not answer /health within 30 s.");
    stopAll(1);
  }
  await new Promise((resolve) => setTimeout(resolve, 300));
}

console.log("Starting a Cloudflare Quick Tunnel (no account, nothing saved)...");
const tunnel = spawn(
  "cloudflared",
  ["tunnel", "--no-autoupdate", "--protocol", "http2", "--url", LOCAL_URL],
  {
    stdio: ["ignore", "pipe", "pipe"],
    shell: isWindows,
  },
);
children.push(tunnel);
tunnel.on("exit", (code) => {
  console.error(`cloudflared stopped (code ${code}).`);
  stopAll(code ?? 1);
});

let announced = false;
const timeout = setTimeout(() => {
  if (!announced) {
    console.error("The tunnel did not connect within 60 s. Check your internet, VPN or firewall.");
    stopAll(1);
  }
}, 60_000);

let link = "";
let connected = false;

function scan(chunk) {
  const text = chunk.toString();
  link ||= TUNNEL_PATTERN.exec(text)?.[0] ?? "";
  connected ||= text.includes("Registered tunnel connection");
  for (const line of text.split("\n")) {
    if (!announced && line.includes(" ERR ")) console.error(line);
  }
  if (!link || !connected || announced) return;
  announced = true;
  clearTimeout(timeout);
  console.log(
    `\n${box([
      "ISLAND CASES IS ONLINE",
      "",
      `Share this link:  ${link}`,
      "",
      `Local:            ${LOCAL_URL}`,
      "Stop:             Ctrl+C in this terminal",
    ])}\n`,
  );
}

tunnel.stdout.on("data", scan);
tunnel.stderr.on("data", scan);
