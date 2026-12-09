import {
  applyMovement,
  ARENAS,
  canJoinTeam,
  canStartMatch,
  chooseSpectatorTarget,
  DEFAULT_FILL_TEAMS,
  eliminationQuota,
  FALL_DEATH_Y,
  firstOpenTeam,
  FRONT_DOOR_POSITION,
  GAME_IDS,
  hallSlot,
  HOST_POSITION,
  INTRO_CARDS_SECONDS,
  INTRO_WALK_SECONDS,
  isGameId,
  isInStartRoom,
  islandSpawnPoint,
  LOBBY_COUNTDOWN_SECONDS,
  MATCH_PHASES,
  MAX_PLAYERS,
  MAX_TEAMS,
  NO_TEAM,
  planBots,
  PLAYER_SPEED,
  resolveCollisions,
  ROOM_BOUNDS,
  stepVertical,
  teamColor,
  teamName,
} from "@island-cases/shared";
import type {
  FxEvent,
  FxKind,
  GameId,
  Highlight,
  MatchPhase,
  MatchResults,
  Obstacle,
  ResultTeam,
  RoundSummary,
} from "@island-cases/shared";

import { BOT_NAMES, createBrain, steerTo } from "./bots.js";
import { createGame } from "./games/index.js";
import type { Contestant, ContestantInput, GameContext, GameSync, MiniGame } from "./types.js";
import { emptySync } from "./types.js";

export interface DirectorTimings {
  lobbyCountdown: number;
  intro: number;
  briefing: number;
  vote: number;
  roomIntro: number;
  result: number;
  final: number;
  game: number;
}

export const DEFAULT_TIMINGS: DirectorTimings = {
  lobbyCountdown: LOBBY_COUNTDOWN_SECONDS,
  intro: INTRO_CARDS_SECONDS + INTRO_WALK_SECONDS,
  briefing: 38,
  vote: 22,
  roomIntro: 10,
  result: 9,
  final: 60,
  game: 1,
};

export interface DirectorOptions {
  rng?: () => number;
  timings?: Partial<DirectorTimings>;
  now?: () => Date;
  mansionObstacles?: () => readonly Obstacle[];
  chooseGame?: (options: readonly GameId[]) => GameId | undefined;
  spawnInMansion?: boolean;
}

const KNOCKBACK_DAMPING = 6;
const ARRIVAL_GRACE = 1.5;
const MOVING_PHASES: ReadonlySet<MatchPhase> = new Set([
  MATCH_PHASES.LOBBY,
  MATCH_PHASES.INTRO,
  MATCH_PHASES.BRIEFING,
  MATCH_PHASES.VOTE,
  MATCH_PHASES.ROOM_PLAY,
  MATCH_PHASES.FINAL,
]);

const NEUTRAL_INPUT: ContestantInput = { moveX: 0, moveZ: 0, yaw: 0, jump: false };

export class MatchDirector {
  phase: MatchPhase = MATCH_PHASES.LOBBY;
  timer = 0;
  phaseDuration = 0;
  round = 0;
  hostId = "";
  fillTeams = DEFAULT_FILL_TEAMS;
  gameId: GameId | "" = "";
  playedGames: GameId[] = [];
  voteOptions: GameId[] = [];
  winnerTeam = NO_TEAM;
  sync: GameSync = emptySync();
  starting = false;
  results: MatchResults;
  latestResults: MatchResults | null = null;

  readonly contestants = new Map<string, Contestant>();
  readonly spectatorTargets = new Map<string, string>();

  private readonly rng: () => number;
  private readonly timings: DirectorTimings;
  private readonly now: () => Date;
  private readonly mansionObstacles: () => readonly Obstacle[];
  private readonly chooseGame: DirectorOptions["chooseGame"];
  private game: MiniGame | null = null;
  private gameTime = 0;
  private participants: Contestant[] = [];
  private startAlive = 0;
  private joinCounter = 0;
  private deathCounter = 0;
  private fxQueue: FxEvent[] = [];
  private arrivalTimer = 0;
  private startedAtMs = 0;
  private roundVotes: Record<string, number> = {};
  private roundEliminated: string[] = [];
  private roundStartedAt = 0;
  private clock = 0;
  private botNameIndex = 0;
  private readonly spawnInMansion: boolean;

  constructor(
    readonly matchId: string,
    options: DirectorOptions = {},
  ) {
    this.rng = options.rng ?? Math.random;
    this.timings = { ...DEFAULT_TIMINGS, ...options.timings };
    this.now = options.now ?? (() => new Date());
    this.mansionObstacles = options.mansionObstacles ?? (() => []);
    this.chooseGame = options.chooseGame;
    this.spawnInMansion = options.spawnInMansion ?? false;
    this.results = this.emptyResults();
  }

  get voteCounts(): number[] {
    return this.voteOptions.map(
      (option) =>
        [...this.contestants.values()].filter((player) => player.alive && player.vote === option)
          .length,
    );
  }

  get humans(): Contestant[] {
    return [...this.contestants.values()].filter((player) => !player.bot && player.connected);
  }

  get skips(): number {
    return this.humans.filter((player) => player.skipped).length;
  }

  get quota(): number {
    return this.phase === MATCH_PHASES.ROOM_PLAY && this.game?.quotaEnds
      ? eliminationQuota(this.startAlive)
      : 0;
  }

  get fallen(): number {
    return this.phase === MATCH_PHASES.ROOM_PLAY || this.phase === MATCH_PHASES.ROOM_RESULT
      ? this.participants.filter((player) => !player.alive).length
      : 0;
  }

  get inMatch(): boolean {
    return this.phase !== MATCH_PHASES.LOBBY;
  }

  drainFx(): FxEvent[] {
    const events = this.fxQueue;
    this.fxQueue = [];
    return events;
  }

  addHuman(id: string, name: string): Contestant {
    const player = this.createContestant(id, name, false);

    if (this.inMatch || this.contestants.size >= MAX_PLAYERS) {
      player.alive = false;
      player.team = NO_TEAM;
      const anchor = this.spectatorAnchor();
      player.x = anchor.x;
      player.z = anchor.z;
    } else {
      player.team = firstOpenTeam(this.contestants.values());
      const spawn = this.lobbySpawn(this.contestants.size);
      player.x = spawn.x;
      player.z = spawn.z;
    }

    this.contestants.set(id, player);
    this.ensureHost();
    return player;
  }

  removePlayer(id: string): void {
    const player = this.contestants.get(id);

    if (!player) {
      return;
    }

    if (this.inMatch && player.alive && player.team !== NO_TEAM) {
      player.bot = true;
      player.connected = true;
      player.name = `${player.name} (IA)`;
      player.brain = createBrain(this.rng);
      player.ready = true;
    } else {
      this.contestants.delete(id);
    }

    if (this.hostId === id) {
      this.hostId = "";
    }

    this.ensureHost();
  }

  setConnected(id: string, connected: boolean): void {
    const player = this.contestants.get(id);

    if (player && !player.bot) {
      player.connected = connected;
      player.autopilot = !connected && this.inMatch;

      if (!connected) {
        player.input = { ...NEUTRAL_INPUT };
      }
    }

    this.ensureHost();
  }

  setAutopilot(id: string, enabled: boolean): void {
    const player = this.contestants.get(id);

    if (player && !player.bot) {
      player.autopilot = enabled;
    }
  }

  setInput(id: string, input: ContestantInput): void {
    const player = this.contestants.get(id);

    if (player && !player.bot && !player.autopilot) {
      player.input = input;
    }
  }

  queueAction(id: string): void {
    const player = this.contestants.get(id);

    if (player && !player.bot && player.alive) {
      player.actionQueued = true;
    }
  }

  joinTeam(id: string, team: number): boolean {
    const player = this.contestants.get(id);

    if (this.phase !== MATCH_PHASES.LOBBY || !player || player.bot || this.starting) {
      return false;
    }

    const others = [...this.contestants.values()].filter((other) => other !== player);
    const target = team === NO_TEAM ? firstOpenTeam(others) : team;

    if (target === NO_TEAM || target === player.team || !canJoinTeam(others, target)) {
      return false;
    }

    player.team = target;
    player.ready = false;
    return true;
  }

  setReady(id: string, ready: boolean): void {
    const player = this.contestants.get(id);

    if (this.phase === MATCH_PHASES.LOBBY && player && !player.bot && !this.starting) {
      player.ready = ready;
    }
  }

  setFill(id: string, teams: number): void {
    if (this.phase === MATCH_PHASES.LOBBY && id === this.hostId && !this.starting) {
      this.fillTeams = Math.max(0, Math.min(MAX_TEAMS, teams));
    }
  }

  canStart(): boolean {
    return canStartMatch([...this.contestants.values()]);
  }

  requestStart(id: string): boolean {
    if (this.phase !== MATCH_PHASES.LOBBY || id !== this.hostId || this.starting) {
      return false;
    }

    if (!this.canStart()) {
      return false;
    }

    this.starting = true;
    this.setPhase(MATCH_PHASES.LOBBY, this.timings.lobbyCountdown);
    return true;
  }

  skip(id: string): void {
    const player = this.contestants.get(id);

    if (this.phase === MATCH_PHASES.BRIEFING && player && id === this.hostId) {
      player.skipped = true;
      this.timer = 0;
    }
  }

  vote(id: string, gameId: string): boolean {
    const player = this.contestants.get(id);

    if (
      this.phase !== MATCH_PHASES.VOTE ||
      !player?.alive ||
      !isGameId(gameId) ||
      !this.voteOptions.includes(gameId)
    ) {
      return false;
    }

    player.vote = gameId;
    return true;
  }

  playAgain(id: string): boolean {
    if (this.phase !== MATCH_PHASES.FINAL || id !== this.hostId) {
      return false;
    }

    this.returnToLobby();
    return true;
  }

  private lobbySpawn(index: number): { x: number; z: number } {
    return this.spawnInMansion ? hallSlot(index) : islandSpawnPoint(index);
  }

  private returnToLobby(): void {
    for (const [playerId, player] of this.contestants) {
      if (player.bot) {
        this.contestants.delete(playerId);
      }
    }

    let index = 0;

    for (const player of this.contestants.values()) {
      this.resetForMatch(player);
      player.ready = false;

      if (player.team === NO_TEAM) {
        player.team = firstOpenTeam(
          [...this.contestants.values()].filter((other) => other !== player),
        );
      }

      const spawn = this.lobbySpawn(index);
      index += 1;
      player.x = spawn.x;
      player.z = spawn.z;
      player.arena = "";
    }

    this.round = 0;
    this.playedGames = [];
    this.voteOptions = [];
    this.gameId = "";
    this.winnerTeam = NO_TEAM;
    this.game = null;
    this.sync = emptySync();
    this.starting = false;
    this.results = this.emptyResults();
    this.botNameIndex = 0;
    this.setPhase(MATCH_PHASES.LOBBY, 0);
  }

  tick(dt: number): void {
    this.clock += dt;

    if (this.phase !== MATCH_PHASES.LOBBY || this.starting) {
      this.timer = Math.max(0, this.timer - dt);
    }

    this.updateBots(dt);
    this.moveContestants(dt);

    switch (this.phase) {
      case MATCH_PHASES.LOBBY:
        if (this.starting && !this.canStart()) {
          this.starting = false;
          this.timer = 0;
        } else if (this.starting && this.timer <= 0) {
          this.beginMatch();
        }
        break;
      case MATCH_PHASES.INTRO:
        this.updateIntro(dt);
        break;
      case MATCH_PHASES.BRIEFING:
        if (this.timer <= 0) {
          this.beginVote();
        }
        break;
      case MATCH_PHASES.VOTE:
        if (this.timer <= 0 || this.everyoneVoted()) {
          this.resolveVote();
        }
        break;
      case MATCH_PHASES.ROOM_INTRO:
        if (this.timer <= 0) {
          this.beginPlay();
        }
        break;
      case MATCH_PHASES.ROOM_PLAY:
        this.updatePlay(dt);
        break;
      case MATCH_PHASES.ROOM_RESULT:
        if (this.timer <= 0) {
          this.afterRound();
        }
        break;
      case MATCH_PHASES.FINAL:
        if (this.timer <= 0) {
          this.returnToLobby();
        }
        break;
    }

    this.updateSpectators();
  }

  private freeSlot(): number {
    const taken = new Set([...this.contestants.values()].map((player) => player.slot));

    for (let slot = 1; slot <= MAX_PLAYERS; slot += 1) {
      if (!taken.has(slot)) {
        return slot;
      }
    }

    return 0;
  }

  private createContestant(id: string, name: string, bot: boolean): Contestant {
    this.joinCounter += 1;

    return {
      id,
      name,
      bot,
      autopilot: false,
      connected: true,
      joinOrder: this.joinCounter,
      slot: this.freeSlot(),
      team: NO_TEAM,
      ready: bot,
      x: 0,
      y: 0,
      z: 0,
      vy: 0,
      rotation: 0,
      input: { ...NEUTRAL_INPUT },
      actionQueued: false,
      alive: true,
      downed: false,
      downedTimer: 0,
      reviveProgress: 0,
      carrying: false,
      safe: false,
      deathCause: "",
      deathOrder: 0,
      arena: "",
      score: 0,
      roundScore: 0,
      knockX: 0,
      knockZ: 0,
      cooldown: 0,
      immunity: 0,
      vote: null,
      skipped: false,
      stats: { roomsSurvived: 0, revives: 0, distance: 0, eliminatedRound: 0 },
      brain: createBrain(this.rng),
    };
  }

  private resetForMatch(player: Contestant): void {
    player.alive = true;
    player.downed = false;
    player.downedTimer = 0;
    player.reviveProgress = 0;
    player.carrying = false;
    player.safe = false;
    player.deathCause = "";
    player.deathOrder = 0;
    player.score = 0;
    player.roundScore = 0;
    player.vote = null;
    player.skipped = false;
    player.y = 0;
    player.vy = 0;
    player.knockX = 0;
    player.knockZ = 0;
    player.stats = { roomsSurvived: 0, revives: 0, distance: 0, eliminatedRound: 0 };
  }

  private ensureHost(): void {
    const current = this.contestants.get(this.hostId);

    if (current && !current.bot && current.connected) {
      return;
    }

    const humans = [...this.contestants.values()]
      .filter((player) => !player.bot)
      .sort((a, b) => a.joinOrder - b.joinOrder);
    const next = humans.find((player) => player.connected) ?? humans[0];

    this.hostId = next?.id ?? "";
  }

  private setPhase(phase: MatchPhase, seconds: number): void {
    this.phase = phase;
    this.timer = seconds;
    this.phaseDuration = seconds;
  }

  private nextBotName(): string {
    const taken = new Set([...this.contestants.values()].map((player) => player.name));

    for (let attempt = 0; attempt < BOT_NAMES.length; attempt += 1) {
      const name = BOT_NAMES[(this.botNameIndex + attempt) % BOT_NAMES.length] ?? "Invitado";

      if (!taken.has(name)) {
        this.botNameIndex += attempt + 1;
        return name;
      }
    }

    this.botNameIndex += 1;
    return `Invitado ${this.botNameIndex}`;
  }

  private addBot(team: number): Contestant {
    const id = `bot-${this.matchId}-${this.joinCounter + 1}`;
    const bot = this.createContestant(id, this.nextBotName(), true);
    bot.team = team;
    this.contestants.set(id, bot);
    return bot;
  }

  private beginMatch(): void {
    this.starting = false;

    for (const [id, player] of this.contestants) {
      if (!player.bot && !player.connected) {
        this.contestants.delete(id);
      }
    }

    const plan = planBots([...this.contestants.values()], this.fillTeams);

    for (const team of plan.partnerTeams) {
      if (this.contestants.size < MAX_PLAYERS) {
        this.addBot(team);
      }
    }

    for (const team of plan.newTeams) {
      if (this.contestants.size + 2 <= MAX_PLAYERS) {
        this.addBot(team);
        this.addBot(team);
      }
    }

    let index = 0;

    for (const player of this.contestants.values()) {
      this.resetForMatch(player);
      const spawn = this.lobbySpawn(index);
      index += 1;
      player.x = spawn.x;
      player.z = spawn.z;
      player.rotation = 0;
      player.arena = "";
    }

    this.startedAtMs = this.now().getTime();
    this.results = this.emptyResults();
    this.results.status = "in_progress";
    this.results.startedAt = this.now().toISOString();
    this.round = 0;
    this.playedGames = [];
    this.winnerTeam = NO_TEAM;
    this.arrivalTimer = 0;
    this.setPhase(MATCH_PHASES.INTRO, this.timings.intro);
  }

  private updateIntro(dt: number): void {
    const humans = this.humans.filter((player) => player.alive);
    const arrived =
      humans.length > 0 && humans.every((player) => isInStartRoom(player.x, player.z));

    this.arrivalTimer = arrived ? this.arrivalTimer + dt : 0;

    if (this.timer > 0 && this.arrivalTimer < ARRIVAL_GRACE) {
      return;
    }

    let index = 0;

    for (const player of this.contestants.values()) {
      if (!player.alive) {
        continue;
      }

      if (!isInStartRoom(player.x, player.z) || player.bot) {
        const slot = hallSlot(index);
        player.x = slot.x;
        player.z = slot.z;
        player.y = 0;
        player.vy = 0;
      }

      player.rotation = 0;
      index += 1;
    }

    for (const player of this.contestants.values()) {
      player.skipped = false;
    }

    this.setPhase(MATCH_PHASES.BRIEFING, this.timings.briefing);
  }

  private beginVote(): void {
    this.voteOptions = GAME_IDS.filter((id) => !this.playedGames.includes(id));
    this.gameId = "";

    for (const player of this.contestants.values()) {
      player.vote = null;

      if (player.bot) {
        player.brain.voteAt = this.timings.vote * (0.15 + this.rng() * 0.45);
      }
    }

    this.setPhase(MATCH_PHASES.VOTE, this.timings.vote);
  }

  private everyoneVoted(): boolean {
    const voters = [...this.contestants.values()].filter(
      (player) => player.alive && (player.bot || player.connected),
    );

    return voters.length > 0 && voters.every((player) => player.vote !== null);
  }

  private resolveVote(): void {
    const counts = this.voteCounts;
    const top = Math.max(0, ...counts);
    const leaders = this.voteOptions.filter((_option, index) => counts[index] === top);
    const forced = this.chooseGame?.(this.voteOptions);
    const chosen =
      forced && this.voteOptions.includes(forced)
        ? forced
        : (leaders[Math.floor(this.rng() * leaders.length)] ?? this.voteOptions[0]);

    if (!chosen) {
      this.finishMatch();
      return;
    }

    this.roundVotes = Object.fromEntries(
      this.voteOptions.map((option, index) => [option, counts[index] ?? 0]),
    );
    this.round += 1;
    this.gameId = chosen;
    this.playedGames.push(chosen);
    this.game = createGame(chosen, this.timings.game);
    this.participants = [...this.contestants.values()].filter((player) => player.alive);
    this.roundEliminated = [];
    this.gameTime = 0;
    this.sync = emptySync();

    for (const player of this.participants) {
      player.arena = chosen;
      player.roundScore = 0;
      player.carrying = false;
      player.safe = false;
      player.downed = false;
      player.downedTimer = 0;
      player.reviveProgress = 0;
      player.cooldown = 0;
      player.immunity = 0;
      player.brain.hasTarget = false;
      player.brain.memory = -1;
      player.brain.timer = 0;
      player.input = { ...NEUTRAL_INPUT };
    }

    this.game.spawn(this.context());
    this.setPhase(MATCH_PHASES.ROOM_INTRO, this.timings.roomIntro);
  }

  private beginPlay(): void {
    this.roundStartedAt = this.clock;
    this.gameTime = 0;
    this.startAlive = this.participants.filter((player) => player.alive).length;
    this.game?.start(this.context());
    this.setPhase(MATCH_PHASES.ROOM_PLAY, this.game?.duration ?? 60);
  }

  private updatePlay(dt: number): void {
    const game = this.game;

    if (!game) {
      this.afterRound();
      return;
    }

    this.gameTime += dt;
    const ctx = this.context();

    for (const player of this.participants) {
      if (player.actionQueued) {
        player.actionQueued = false;

        if (player.alive && !player.downed && player.cooldown <= 0) {
          game.onAction(ctx, player);
        }
      }

      player.cooldown = Math.max(0, player.cooldown - dt);
      player.immunity = Math.max(0, player.immunity - dt);
    }

    game.update(ctx, dt);

    const quotaMet = game.quotaEnds && ctx.startAlive - ctx.alive().length >= ctx.quota;

    if (quotaMet || game.isFinished(ctx) || this.gameTime > game.duration + 30) {
      game.finish(ctx);
      this.endRoom();
    }
  }

  private endRoom(): void {
    for (const player of this.participants) {
      if (player.alive && player.y < -0.5) {
        this.eliminate(player, "fell");
      }
    }

    const alive = this.participants.filter((player) => player.alive);

    if (alive.length === 0 && this.participants.length > 0) {
      const lastOrder = Math.max(...this.participants.map((player) => player.deathOrder));
      const lastTeam = this.participants.find((player) => player.deathOrder === lastOrder)?.team;

      for (const player of this.participants) {
        if (player.team === lastTeam) {
          player.alive = true;
          player.deathCause = "";
          player.stats.eliminatedRound = 0;
          this.roundEliminated = this.roundEliminated.filter((name) => name !== player.name);
          this.pushFx("spared", player);
        }
      }
    }

    for (const player of this.participants) {
      player.downed = false;
      player.carrying = false;
      player.input = { ...NEUTRAL_INPUT };
      player.y = Math.max(player.y, 0);
      player.vy = 0;

      if (player.alive) {
        player.stats.roomsSurvived += 1;
        player.score += 100;
      }
    }

    const summary: RoundSummary = {
      round: this.round,
      gameId: this.gameId || "last-tile",
      votes: this.roundVotes,
      eliminated: [...this.roundEliminated],
      survivors: this.participants.filter((player) => player.alive).length,
      durationSeconds: Math.round(this.clock - this.roundStartedAt),
    };
    this.results.rounds.push(summary);
    this.setPhase(MATCH_PHASES.ROOM_RESULT, this.timings.result);
  }

  private afterRound(): void {
    const aliveTeams = new Set(
      [...this.contestants.values()]
        .filter((player) => player.alive && player.team !== NO_TEAM)
        .map((player) => player.team),
    );

    this.game = null;

    if (aliveTeams.size <= 1 || this.playedGames.length >= GAME_IDS.length) {
      this.finishMatch();
      return;
    }

    this.sendSurvivorsToHall();
    this.beginVote();
  }

  private sendSurvivorsToHall(): void {
    let index = 0;

    for (const player of this.contestants.values()) {
      player.arena = "";
      player.safe = false;
      player.carrying = false;
      player.y = 0;
      player.vy = 0;
      player.knockX = 0;
      player.knockZ = 0;

      if (player.alive) {
        const slot = hallSlot(index);
        player.x = slot.x;
        player.z = slot.z;
        player.rotation = 0;
        index += 1;
      }
    }

    this.sync = emptySync();
  }

  private finishMatch(): void {
    this.sendSurvivorsToHall();
    this.gameId = "";
    const teams = this.rankTeams();
    this.winnerTeam = teams[0]?.team ?? NO_TEAM;

    const winners = [...this.contestants.values()].filter(
      (player) => player.team === this.winnerTeam,
    );

    winners.forEach((player, index) => {
      player.x = HOST_POSITION.x - 0.7 + index * 1.4;
      player.z = HOST_POSITION.z - 2.6;
      player.rotation = Math.PI;
    });

    this.results.status = "ended";
    this.results.endedAt = this.now().toISOString();
    this.results.durationSeconds = Math.round((this.now().getTime() - this.startedAtMs) / 1000);
    this.results.winnerTeam = this.winnerTeam;
    this.results.teams = teams;
    this.results.highlights = this.highlights();
    this.latestResults = this.results;
    this.setPhase(MATCH_PHASES.FINAL, this.timings.final);
  }

  private rankTeams(): ResultTeam[] {
    const byTeam = new Map<number, Contestant[]>();

    for (const player of this.contestants.values()) {
      if (player.team === NO_TEAM) {
        continue;
      }

      const members = byTeam.get(player.team) ?? [];
      members.push(player);
      byTeam.set(player.team, members);
    }

    const entries = [...byTeam.entries()].map(([team, members]) => {
      const alive = members.some((member) => member.alive);
      const score = members.reduce((sum, member) => sum + member.score, 0);
      const lastDeath = Math.max(...members.map((member) => member.deathOrder));

      return { team, members, alive, score, lastDeath, tiebreak: this.rng() };
    });

    entries.sort((a, b) => {
      if (a.alive !== b.alive) {
        return a.alive ? -1 : 1;
      }

      if (a.alive) {
        return b.score - a.score || a.tiebreak - b.tiebreak;
      }

      return b.lastDeath - a.lastDeath || b.score - a.score;
    });

    return entries.map((entry, index) => ({
      team: entry.team,
      name: teamName(entry.team),
      color: teamColor(entry.team),
      placement: index + 1,
      score: entry.score,
      alive: entry.alive,
      members: entry.members.map((member) => ({
        id: member.id,
        name: member.name,
        slot: member.slot,
        bot: member.bot,
        alive: member.alive,
        score: member.score,
        roomsSurvived: member.stats.roomsSurvived,
        revives: member.stats.revives,
        distance: Math.round(member.stats.distance),
        deathCause: member.deathCause,
        eliminatedRound: member.stats.eliminatedRound,
      })),
    }));
  }

  private highlights(): Highlight[] {
    const players = [...this.contestants.values()].filter((player) => player.team !== NO_TEAM);
    const list: Highlight[] = [];
    const best = (
      score: (player: Contestant) => number,
    ): { player: Contestant; value: number } | null => {
      let winner: Contestant | null = null;
      let value = 0;

      for (const player of players) {
        const candidate = score(player);

        if (candidate > value) {
          winner = player;
          value = candidate;
        }
      }

      return winner ? { player: winner, value } : null;
    };

    const top = best((player) => player.score);
    const rescuer = best((player) => player.stats.revives);
    const walker = best((player) => player.stats.distance);
    const first = players
      .filter((player) => player.deathOrder > 0)
      .sort((a, b) => a.deathOrder - b.deathOrder)[0];

    if (top) {
      list.push({ label: "Mayor puntuación", name: top.player.name, value: `${top.value} pts` });
    }

    if (rescuer) {
      list.push({
        label: "Ángel de la guarda",
        name: rescuer.player.name,
        value: `${rescuer.value} rescates`,
      });
    }

    if (walker) {
      list.push({
        label: "Incansable",
        name: walker.player.name,
        value: `${Math.round(walker.value)} m`,
      });
    }

    if (first) {
      list.push({
        label: "Primera caída",
        name: first.name,
        value: `Ronda ${first.stats.eliminatedRound}`,
      });
    }

    return list;
  }

  private emptyResults(): MatchResults {
    return {
      matchId: this.matchId,
      status: "lobby",
      startedAt: null,
      endedAt: null,
      durationSeconds: 0,
      winnerTeam: NO_TEAM,
      rounds: [],
      teams: [],
      highlights: [],
    };
  }

  private context(): GameContext {
    const gameId = (this.gameId || "last-tile") as GameId;
    const participants = this.participants;

    return {
      rng: this.rng,
      arena: ARENAS[gameId],
      finalRound: this.playedGames.length >= GAME_IDS.length,
      participants,
      time: this.gameTime,
      sync: this.sync,
      startAlive: this.startAlive,
      quota: eliminationQuota(this.startAlive),
      alive: () => participants.filter((player) => player.alive),
      partnerOf: (player) =>
        participants.find((other) => other !== player && other.team === player.team),
      eliminate: (player, cause) => this.eliminate(player, cause),
      fx: (kind, player, extra) => this.pushFx(kind, player, extra?.cause, extra?.by),
      award: (player, points) => {
        player.roundScore += points;
        player.score += points;
      },
    };
  }

  private eliminate(player: Contestant, cause: string): void {
    if (!player.alive) {
      return;
    }

    this.deathCounter += 1;
    player.alive = false;
    player.downed = false;
    player.carrying = false;
    player.deathCause = cause;
    player.deathOrder = this.deathCounter;
    player.stats.eliminatedRound = this.round;
    player.input = { ...NEUTRAL_INPUT };
    this.roundEliminated.push(player.name);
    this.pushFx("eliminated", player, cause);
  }

  private pushFx(kind: FxKind, player: Contestant, cause?: string, by?: string): void {
    this.fxQueue.push({
      kind,
      id: player.id,
      x: Math.round(player.x * 100) / 100,
      z: Math.round(player.z * 100) / 100,
      ...(cause ? { cause } : {}),
      ...(by ? { by } : {}),
    });
  }

  private spectatorAnchor(): { x: number; z: number } {
    return { x: FRONT_DOOR_POSITION.x, z: FRONT_DOOR_POSITION.z + 4 };
  }

  private updateBots(dt: number): void {
    const ctx = this.phase === MATCH_PHASES.ROOM_PLAY && this.game ? this.context() : null;
    let slot = 0;

    for (const bot of this.contestants.values()) {
      if ((!bot.bot && !bot.autopilot) || !bot.alive) {
        continue;
      }

      bot.brain.timer += dt;
      bot.brain.jumpLock = Math.max(0, bot.brain.jumpLock - dt);
      let intent = { moveX: 0, moveZ: 0, jump: false, action: false };

      if (ctx && this.game) {
        intent = this.game.botIntent(ctx, bot, dt);
      } else if (this.phase === MATCH_PHASES.INTRO) {
        intent = this.introIntent(bot);
      } else if (
        this.phase === MATCH_PHASES.BRIEFING ||
        this.phase === MATCH_PHASES.VOTE ||
        this.phase === MATCH_PHASES.FINAL
      ) {
        const target = hallSlot(slot);
        intent = steerTo(bot, target.x, target.z, 0.3);
      }

      slot += 1;

      if (this.phase === MATCH_PHASES.VOTE && bot.vote === null) {
        if (this.phaseDuration - this.timer >= bot.brain.voteAt) {
          bot.vote = this.voteOptions[Math.floor(this.rng() * this.voteOptions.length)] ?? null;
        }
      }

      if (intent.action) {
        bot.actionQueued = true;
      }

      const yaw =
        intent.moveX !== 0 || intent.moveZ !== 0
          ? Math.atan2(intent.moveX, intent.moveZ)
          : bot.rotation;
      bot.input = { moveX: intent.moveX, moveZ: intent.moveZ, yaw, jump: intent.jump };
    }
  }

  private introIntent(bot: Contestant) {
    const doorApproach = { x: FRONT_DOOR_POSITION.x, z: FRONT_DOOR_POSITION.z - 2 };
    const inside = { x: FRONT_DOOR_POSITION.x + (bot.brain.skill - 0.7) * 4, z: -5 };

    if (bot.brain.timer < bot.brain.skill * 2) {
      return { moveX: 0, moveZ: 0, jump: false, action: false };
    }

    if (bot.z < FRONT_DOOR_POSITION.z - 1) {
      const lateral = Math.abs(bot.x - doorApproach.x);
      return lateral > 0.8 || bot.z < doorApproach.z - 0.5
        ? steerTo(bot, doorApproach.x, doorApproach.z, 0.4)
        : steerTo(bot, inside.x, inside.z, 0.4);
    }

    return steerTo(bot, inside.x, inside.z, 0.4);
  }

  private moveContestants(dt: number): void {
    const movingPhase =
      MOVING_PHASES.has(this.phase) && !(this.phase === MATCH_PHASES.LOBBY && this.starting);
    const ctx = this.phase === MATCH_PHASES.ROOM_PLAY && this.game ? this.context() : null;
    const mansionObstacles = this.mansionObstacles();

    for (const player of this.contestants.values()) {
      if (!player.alive || (!player.bot && !player.connected && !player.autopilot)) {
        continue;
      }

      const arena = player.arena ? ARENAS[player.arena] : null;
      const game = arena && this.game?.id === player.arena ? this.game : null;
      const allowed =
        movingPhase &&
        !player.downed &&
        player.y > -0.5 &&
        (!game || !ctx || game.canMove(ctx, player));
      const factor = game && ctx ? game.speedFactor(ctx, player) : 1;
      const input = allowed ? player.input : NEUTRAL_INPUT;
      const startX = player.x;
      const startZ = player.z;
      const obstacles = arena ? arena.obstacles : mansionObstacles;

      applyMovement(
        player,
        input,
        PLAYER_SPEED * factor,
        dt,
        ROOM_BOUNDS,
        obstacles,
        arena?.area ?? null,
      );

      if (player.knockX !== 0 || player.knockZ !== 0) {
        player.x += player.knockX * dt;
        player.z += player.knockZ * dt;

        if (arena) {
          player.x = Math.min(arena.area.maxX, Math.max(arena.area.minX, player.x));
          player.z = Math.min(arena.area.maxZ, Math.max(arena.area.minZ, player.z));
          resolveCollisions(player, arena.obstacles);
        }

        const damping = Math.exp(-KNOCKBACK_DAMPING * dt);
        player.knockX = Math.abs(player.knockX * damping) < 0.05 ? 0 : player.knockX * damping;
        player.knockZ = Math.abs(player.knockZ * damping) < 0.05 ? 0 : player.knockZ * damping;
      }

      if (input.moveX !== 0 || input.moveZ !== 0) {
        player.rotation = input.yaw;
      }

      const supported = game && ctx ? game.supported(ctx, player.x, player.z) : true;
      stepVertical(player, allowed && input.jump, supported, dt);
      player.stats.distance += Math.hypot(player.x - startX, player.z - startZ);

      if (player.y < FALL_DEATH_Y) {
        player.y = FALL_DEATH_Y;
        this.eliminate(player, "fell");
      }
    }
  }

  private updateSpectators(): void {
    const view = [...this.contestants.entries()].map(
      ([id, player]) =>
        [
          id,
          { team: player.team, alive: player.alive, connected: player.connected || player.bot },
        ] as const,
    );

    this.spectatorTargets.clear();

    for (const [id, player] of this.contestants) {
      if (!player.alive) {
        this.spectatorTargets.set(id, chooseSpectatorTarget(view, id));
      }
    }
  }
}
