import { MAX_MATCH_PLAYERS, MIN_MATCH_PLAYERS, MINIGAME_IDS, NO_TEAM } from "@island-cases/shared";
import type { MatchPhase, MatchResult, PlayerStatus, RoundRecord } from "@island-cases/shared";

export interface MatchTimings {
  briefing: number;
  vote: number;
  countdown: number;
  play: number;
  result: number;
  elimination: number;
  final: number;
}

export const DEFAULT_TIMINGS: MatchTimings = {
  briefing: 6,
  vote: 20,
  countdown: 3,
  play: 30,
  result: 4,
  elimination: 4,
  final: 8,
};

export const VOTE_OPTION_COUNT = 3;
export const MIN_PRESS_INTERVAL = 0.05;

export interface FlowPlayer {
  id: string;
  name: string;
  status: PlayerStatus;
  team: number;
  vote: string | null;
  lastPressAt: number;
}

export interface MatchFlowOptions {
  random?: () => number;
  timings?: Partial<MatchTimings>;
  now?: () => Date;
}

const RUNNING_PHASES: ReadonlySet<MatchPhase> = new Set([
  "BRIEFING",
  "VOTE",
  "ROOM_COUNTDOWN",
  "ROOM_PLAY",
  "ROOM_RESULT",
  "ELIMINATION",
]);

export class MatchFlow {
  phase: MatchPhase = "LOBBY";
  timeLeft = 0;
  round = 0;
  voteOptions: string[] = [];
  gameId = "";
  scores: [number, number] = [0, 0];
  winnerTeam = NO_TEAM;
  winnerId = "";

  readonly players = new Map<string, FlowPlayer>();
  readonly result: MatchResult;

  private readonly random: () => number;
  private readonly timings: MatchTimings;
  private readonly now: () => Date;
  private elapsed = 0;
  private currentRound: RoundRecord | null = null;

  constructor(matchId: string, options: MatchFlowOptions = {}) {
    this.random = options.random ?? Math.random;
    this.timings = { ...DEFAULT_TIMINGS, ...options.timings };
    this.now = options.now ?? (() => new Date());
    this.result = {
      matchId,
      status: "lobby",
      startedAt: null,
      endedAt: null,
      players: [],
      rounds: [],
      eliminationOrder: [],
      winner: null,
    };
  }

  get isRunning(): boolean {
    return RUNNING_PHASES.has(this.phase);
  }

  get alivePlayers(): FlowPlayer[] {
    return [...this.players.values()].filter((player) => player.status === "alive");
  }

  get voteCounts(): number[] {
    return this.voteOptions.map(
      (option) => this.alivePlayers.filter((player) => player.vote === option).length,
    );
  }

  addPlayer(id: string, name: string): FlowPlayer {
    const canPlay = this.phase === "LOBBY" && this.alivePlayers.length < MAX_MATCH_PLAYERS;
    const player: FlowPlayer = {
      id,
      name,
      status: canPlay ? "alive" : "spectator",
      team: NO_TEAM,
      vote: null,
      lastPressAt: -Infinity,
    };

    this.players.set(id, player);
    return player;
  }

  removePlayer(id: string): void {
    const player = this.players.get(id);

    if (!player) {
      return;
    }

    this.players.delete(id);

    if (player.status === "alive" && this.isRunning) {
      this.result.eliminationOrder.push({
        sessionId: id,
        name: player.name,
        round: this.round,
        reason: "left",
      });

      if (this.alivePlayers.length <= 1) {
        this.enterFinal();
        return;
      }

      if (this.phase === "VOTE") {
        this.closeVoteIfComplete();
      }
    }
  }

  start(requesterId: string): boolean {
    const requester = this.players.get(requesterId);

    if (this.phase !== "LOBBY" || requester?.status !== "alive") {
      return false;
    }

    const contestants = this.alivePlayers;

    if (contestants.length < MIN_MATCH_PLAYERS) {
      return false;
    }

    this.result.status = "in_progress";
    this.result.startedAt = this.now().toISOString();
    this.result.players = contestants.map((player) => ({
      sessionId: player.id,
      name: player.name,
    }));
    this.setPhase("BRIEFING", this.timings.briefing);
    return true;
  }

  vote(playerId: string, gameId: string): boolean {
    const player = this.players.get(playerId);

    if (this.phase !== "VOTE" || player?.status !== "alive" || !this.voteOptions.includes(gameId)) {
      return false;
    }

    player.vote = gameId;
    this.closeVoteIfComplete();
    return true;
  }

  press(playerId: string): boolean {
    const player = this.players.get(playerId);

    if (
      this.phase !== "ROOM_PLAY" ||
      player?.status !== "alive" ||
      (player.team !== 0 && player.team !== 1) ||
      this.elapsed - player.lastPressAt < MIN_PRESS_INTERVAL
    ) {
      return false;
    }

    player.lastPressAt = this.elapsed;
    this.scores[player.team] += 1;
    return true;
  }

  update(dt: number): void {
    this.elapsed += dt;

    if (this.phase === "LOBBY" || this.phase === "ENDED") {
      return;
    }

    this.timeLeft = Math.max(0, this.timeLeft - dt);

    if (this.timeLeft > 0) {
      return;
    }

    switch (this.phase) {
      case "BRIEFING":
        this.beginRound();
        break;
      case "VOTE":
        this.resolveVote();
        break;
      case "ROOM_COUNTDOWN":
        this.scores = [0, 0];
        this.setPhase("ROOM_PLAY", this.timings.play);
        break;
      case "ROOM_PLAY":
        this.resolveMinigame();
        break;
      case "ROOM_RESULT":
        this.eliminateLosers();
        break;
      case "ELIMINATION":
        if (this.alivePlayers.length > 1) {
          this.beginRound();
        } else {
          this.enterFinal();
        }
        break;
      case "FINAL":
        this.phase = "ENDED";
        this.timeLeft = 0;
        this.result.status = "ended";
        this.result.endedAt = this.now().toISOString();
        break;
    }
  }

  private setPhase(phase: MatchPhase, seconds: number): void {
    this.phase = phase;
    this.timeLeft = seconds;
  }

  private beginRound(): void {
    this.round += 1;
    this.gameId = "";
    this.scores = [0, 0];
    this.winnerTeam = NO_TEAM;

    for (const player of this.players.values()) {
      player.team = NO_TEAM;
      player.vote = null;
    }

    const alive = this.shuffle(this.alivePlayers);
    const bye = alive.length % 2 === 1 ? (alive.pop() ?? null) : null;
    const half = alive.length / 2;

    alive.forEach((player, index) => {
      player.team = index < half ? 0 : 1;
    });

    this.voteOptions = this.shuffle([...MINIGAME_IDS]).slice(0, VOTE_OPTION_COUNT);
    this.currentRound = {
      round: this.round,
      gameId: "",
      votes: {},
      teams: [
        alive.filter((player) => player.team === 0).map((player) => player.name),
        alive.filter((player) => player.team === 1).map((player) => player.name),
      ],
      bye: bye?.name ?? null,
      scores: [0, 0],
      winnerTeam: null,
      eliminated: [],
    };
    this.result.rounds.push(this.currentRound);
    this.setPhase("VOTE", this.timings.vote);
  }

  private closeVoteIfComplete(): void {
    if (this.alivePlayers.every((player) => player.vote !== null)) {
      this.timeLeft = 0;
    }
  }

  private resolveVote(): void {
    const counts = this.voteCounts;
    const top = Math.max(0, ...counts);
    const leaders = this.voteOptions.filter((_option, index) => counts[index] === top);

    this.gameId = this.pick(leaders) ?? this.voteOptions[0] ?? MINIGAME_IDS[0];

    if (this.currentRound) {
      this.currentRound.gameId = this.gameId;
      this.currentRound.votes = Object.fromEntries(
        this.voteOptions.map((option, index) => [option, counts[index] ?? 0]),
      );
    }

    this.setPhase("ROOM_COUNTDOWN", this.timings.countdown);
  }

  private resolveMinigame(): void {
    const alive = this.alivePlayers;
    const hasA = alive.some((player) => player.team === 0);
    const hasB = alive.some((player) => player.team === 1);
    const [scoreA, scoreB] = this.scores;

    if (hasA && !hasB) {
      this.winnerTeam = 0;
    } else if (hasB && !hasA) {
      this.winnerTeam = 1;
    } else if (scoreA !== scoreB) {
      this.winnerTeam = scoreA > scoreB ? 0 : 1;
    } else {
      this.winnerTeam = this.random() < 0.5 ? 0 : 1;
    }

    if (this.currentRound) {
      this.currentRound.scores = [scoreA, scoreB];
      this.currentRound.winnerTeam = this.winnerTeam === 0 ? 0 : 1;
    }

    this.setPhase("ROOM_RESULT", this.timings.result);
  }

  private eliminateLosers(): void {
    const losingTeam = this.winnerTeam === 0 ? 1 : 0;

    for (const player of this.alivePlayers) {
      if (player.team !== losingTeam) {
        continue;
      }

      player.status = "eliminated";
      this.currentRound?.eliminated.push(player.name);
      this.result.eliminationOrder.push({
        sessionId: player.id,
        name: player.name,
        round: this.round,
        reason: "lost",
      });
    }

    this.setPhase("ELIMINATION", this.timings.elimination);
  }

  private enterFinal(): void {
    const [survivor] = this.alivePlayers;

    for (const player of this.players.values()) {
      player.team = NO_TEAM;
    }

    this.winnerId = survivor?.id ?? "";
    this.result.winner = survivor ? { sessionId: survivor.id, name: survivor.name } : null;
    this.setPhase("FINAL", this.timings.final);
  }

  private pick<T>(items: readonly T[]): T | undefined {
    return items[Math.floor(this.random() * items.length)];
  }

  private shuffle<T>(items: T[]): T[] {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(this.random() * (index + 1));
      const current = items[index] as T;
      items[index] = items[swap] as T;
      items[swap] = current;
    }

    return items;
  }
}
