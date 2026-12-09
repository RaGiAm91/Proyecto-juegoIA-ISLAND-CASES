import { expect, test, type Page } from "@playwright/test";

interface DebugSnapshot {
  local: {
    x: number;
    y: number;
    z: number;
    alive: boolean;
    spectating: boolean;
    spectatorTarget: string;
  } | null;
  authoritative: { x: number; z: number } | null;
  remote: Array<{ sessionId: string; x: number; z: number; alive: boolean }>;
  cameraTarget: { x: number; z: number } | null;
  cameraAlpha: number;
  cameraBeta: number;
  pointerLocked: boolean;
  viewedArena: string | null;
}

type DebugWindow = Window & {
  __islandCasesDebug?: {
    getSnapshot: () => DebugSnapshot;
    setPlayerPosition: (x: number, z: number) => void;
    setCameraAlpha: (alpha: number) => void;
  };
};

const PHASE_TIMEOUT = 90_000;

function trackErrors(page: Page): string[] {
  const errors: string[] = [];

  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  return errors;
}

async function join(page: Page, name: string): Promise<void> {
  await page.goto("/");
  await expect(page.getByTestId("title-screen")).toBeVisible();
  await page.getByLabel("Tu nombre").fill(name);
  await page.getByRole("button", { name: "Jugar" }).click();
  await expect(page.getByTestId("lobby")).toBeVisible({ timeout: 30_000 });
}

async function snapshot(page: Page): Promise<DebugSnapshot> {
  const value = await page.evaluate(() =>
    (window as DebugWindow).__islandCasesDebug?.getSnapshot(),
  );

  if (!value) {
    throw new Error("La escena aún no está lista.");
  }

  return value;
}

async function phaseOf(page: Page): Promise<string | null> {
  return page.getByTestId("match-phase").getAttribute("data-phase");
}

async function waitForPhase(page: Page, phases: string[], timeout = PHASE_TIMEOUT): Promise<void> {
  await expect
    .poll(async () => phases.includes((await phaseOf(page)) ?? ""), { timeout })
    .toBe(true);
}

async function teleport(page: Page, x: number, z: number): Promise<void> {
  await page.evaluate(
    ({ x: px, z: pz }) => (window as DebugWindow).__islandCasesDebug?.setPlayerPosition(px, pz),
    { x, z },
  );
}

async function walkUntilEliminated(page: Page): Promise<void> {
  await page.keyboard.down("w");
  await expect(page.getByTestId("death-overlay")).toBeVisible({ timeout: 60_000 });
  await page.keyboard.up("w");
}

test("dos jugadores forman pareja, votan un minijuego de supervivencia, caen, espectan y ven el resultado", async ({
  browser,
}) => {
  test.skip(
    Boolean(process.env.CI),
    "El segundo jugador no llega al lobby en el renderizado por software de CI. Se sigue ejecutando en local con npm run test:e2e.",
  );
  test.setTimeout(420_000);

  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const errorsA = trackErrors(pageA);
  const errorsB = trackErrors(pageB);

  await join(pageA, "Ada");
  await expect(pageA.getByTestId("player-count")).toContainText("1");
  await join(pageB, "Borges");
  await expect(pageA.getByTestId("player-count")).toContainText("2");

  const firstTeam = pageA.locator('[data-team="0"]');
  await expect(firstTeam).toContainText("Ada");
  await expect(firstTeam).toContainText("Borges");
  await expect(pageB.getByTestId("start-button")).toHaveCount(0);

  const fill = pageA.getByTestId("fill-teams");
  await expect(fill).toHaveText("8");

  for (let index = 0; index < 6; index += 1) {
    await pageA.getByRole("button", { name: "Menos parejas" }).click();
  }

  await expect(fill).toHaveText("2");
  await expect(pageA.getByTestId("start-button")).toBeDisabled();
  await pageA.getByTestId("ready-button").click();
  await pageB.getByTestId("ready-button").click();
  await expect(pageA.getByTestId("start-button")).toBeEnabled();
  await pageA.getByTestId("start-button").click();

  await waitForPhase(pageA, ["INTRO"]);
  await waitForPhase(pageB, ["INTRO"]);
  await expect(pageA.getByTestId("intro-objective")).toBeVisible();
  await expect.poll(async () => (await snapshot(pageA)).remote.length, { timeout: 20_000 }).toBe(3);

  await teleport(pageA, -6, -4);
  await teleport(pageB, -5, -4);
  await waitForPhase(pageA, ["BRIEFING"]);
  await expect(pageA.getByTestId("host-dialog")).toBeVisible();
  await expect(pageB.getByTestId("skip-button")).toHaveCount(0);
  await pageA.getByTestId("skip-button").click();

  await waitForPhase(pageA, ["VOTE"]);
  await expect(pageA.getByTestId("vote-card")).toHaveCount(6);
  await pageA.locator('[data-testid="vote-card"][data-game="red-light"]').click();
  await pageB.locator('[data-testid="vote-card"][data-game="red-light"]').click();

  await waitForPhase(pageA, ["ROOM_INTRO", "ROOM_PLAY"]);
  await waitForPhase(pageA, ["ROOM_PLAY"]);
  await waitForPhase(pageB, ["ROOM_PLAY"]);
  await expect(pageA.getByTestId("game-hud")).toHaveAttribute("data-game", "red-light");
  await expect(pageA.getByTestId("red-light")).toBeVisible();
  await expect
    .poll(async () => (await snapshot(pageA)).viewedArena, { timeout: 20_000 })
    .toBe("red-light");

  await walkUntilEliminated(pageA);
  await expect(pageA.getByTestId("spectator-banner")).toHaveAttribute("data-alive", "false");
  await expect
    .poll(async () => (await snapshot(pageA)).local?.alive, { timeout: 20_000 })
    .toBe(false);
  await expect(pageB.getByTestId("spectator-banner")).toHaveCount(0);
  await expect(pageB.getByTestId("kill-feed")).toContainText("Ada");

  await walkUntilEliminated(pageB);
  await expect(pageB.getByTestId("spectator-banner")).toHaveAttribute("data-alive", "false");

  await waitForPhase(pageA, ["FINAL"], 150_000);
  await expect(pageA.getByTestId("results-screen")).toBeVisible({ timeout: 20_000 });
  await expect(pageA.getByTestId("winner-team")).toHaveAttribute("data-team", /\d/);
  await expect(pageA.getByTestId("play-again")).toBeVisible();
  await expect(pageB.getByTestId("results-screen")).toBeVisible({ timeout: 20_000 });
  await expect(pageB.getByTestId("play-again")).toHaveCount(0);

  await pageA.getByTestId("play-again").click();
  await waitForPhase(pageA, ["LOBBY"]);
  await waitForPhase(pageB, ["LOBBY"]);
  await expect(pageA.getByTestId("lobby")).toBeVisible();

  await pageA.screenshot({ path: "test-results/multiplayer-a.png" });
  await pageB.screenshot({ path: "test-results/multiplayer-b.png" });

  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);

  await contextA.close();
  await contextB.close();
});
