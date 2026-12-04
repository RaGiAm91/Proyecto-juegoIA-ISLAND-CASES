import { describe, expect, it } from "vitest";

import { serverUrlFor } from "./NetworkClient";

function page(url: string) {
  const parsed = new URL(url);
  return {
    protocol: parsed.protocol,
    hostname: parsed.hostname,
    port: parsed.port,
    origin: parsed.origin,
  };
}

describe("serverUrlFor", () => {
  it("uses the same origin through an https tunnel", () => {
    expect(serverUrlFor(page("https://abc-def.trycloudflare.com/"))).toBe(
      "https://abc-def.trycloudflare.com",
    );
  });

  it("uses the same origin when the game server serves the page", () => {
    expect(serverUrlFor(page("http://192.168.1.20:2567/"))).toBe("http://192.168.1.20:2567");
  });

  it("points the Vite dev page at the game server port", () => {
    expect(serverUrlFor(page("http://localhost:5173/"))).toBe("http://localhost:2567");
  });
});
