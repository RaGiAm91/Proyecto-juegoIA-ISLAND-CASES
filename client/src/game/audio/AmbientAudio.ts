import { MATCH_PHASES, type MatchPhase } from "@island-cases/shared";

const TRACK_FILES = {
  bathed: "music/bathed-in-the-light.mp3",
  chill: "music/chill-wave.mp3",
  magic: "music/magic-forest.mp3",
  investigations: "music/investigations.mp3",
  darkling: "music/darkling.mp3",
  hitman: "music/hitman.mp3",
  volatile: "music/volatile-reaction.mp3",
  finale: "music/impact-prelude.mp3",
} as const;

type TrackId = keyof typeof TRACK_FILES;

const ZONE_TRACKS: Readonly<Record<string, TrackId>> = {
  "entrance-hall": "investigations",
  library: "bathed",
  "main-hall": "chill",
  "dining-room": "magic",
  kitchen: "magic",
  "north-hall": "bathed",
  bedroom: "bathed",
  bathroom: "bathed",
  lounge: "chill",
  "portrait-gallery": "chill",
  office: "magic",
  "master-bedroom": "bathed",
  warehouse: "magic",
  island: "chill",
};

const PHASE_TRACKS: Partial<Record<MatchPhase, TrackId>> = {
  [MATCH_PHASES.BRIEFING]: "darkling",
  [MATCH_PHASES.VOTE]: "hitman",
  [MATCH_PHASES.ROOM_INTRO]: "volatile",
  [MATCH_PHASES.ROOM_PLAY]: "volatile",
  [MATCH_PHASES.ROOM_RESULT]: "volatile",
  [MATCH_PHASES.FINAL]: "finale",
};

const TRACK_GAIN: Partial<Record<TrackId, number>> = {
  volatile: 0.85,
  finale: 1.1,
};

const MUSIC_VOLUME = 0.14;

export class AmbientAudio {
  private readonly tracks = new Map<TrackId, HTMLAudioElement>();
  private readonly fades = new Map<HTMLAudioElement, ReturnType<typeof setInterval>>();
  private currentId: TrackId = "investigations";
  private started = false;
  private master = 0.8;

  start(): void {
    if (this.started) {
      return;
    }

    const audio = this.track(this.currentId);
    audio.volume = this.level(this.currentId);
    audio.play().catch(() => undefined);
    this.started = true;
  }

  setMasterVolume(volume: number): void {
    this.master = Math.max(0, Math.min(1, volume));
    const audio = this.tracks.get(this.currentId);

    if (audio && this.started) {
      this.fade(audio, this.level(this.currentId), 200);
    }
  }

  setZone(zoneId: string | null, phase: MatchPhase | null): void {
    const byPhase = phase ? PHASE_TRACKS[phase] : undefined;
    const nextId = byPhase ?? (zoneId ? (ZONE_TRACKS[zoneId] ?? this.currentId) : this.currentId);

    if (nextId === this.currentId) {
      return;
    }

    const previous = this.tracks.get(this.currentId);
    const next = this.track(nextId);

    if (previous && previous !== next) {
      this.fade(previous, 0, 900, () => previous.pause());
    }

    this.currentId = nextId;

    if (this.started) {
      next.volume = 0;
      next.play().catch(() => undefined);
      this.fade(next, this.level(nextId), 900);
    }
  }

  dispose(): void {
    for (const timer of this.fades.values()) {
      clearInterval(timer);
    }

    this.fades.clear();

    for (const audio of this.tracks.values()) {
      audio.pause();
      audio.src = "";
    }

    this.tracks.clear();
    this.started = false;
  }

  private level(id: TrackId): number {
    return MUSIC_VOLUME * (TRACK_GAIN[id] ?? 1) * this.master;
  }

  private track(id: TrackId): HTMLAudioElement {
    const existing = this.tracks.get(id);

    if (existing) {
      return existing;
    }

    const audio = new Audio(`${import.meta.env.BASE_URL}audio/${TRACK_FILES[id]}`);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0;
    this.tracks.set(id, audio);
    return audio;
  }

  private fade(audio: HTMLAudioElement, target: number, duration: number, done?: () => void): void {
    const existing = this.fades.get(audio);

    if (existing) {
      clearInterval(existing);
    }

    const start = audio.volume;
    const startedAt = performance.now();

    const timer = setInterval(() => {
      const progress = Math.min((performance.now() - startedAt) / duration, 1);
      audio.volume = Math.max(0, Math.min(1, start + (target - start) * progress));

      if (progress >= 1) {
        clearInterval(timer);
        this.fades.delete(audio);
        done?.();
      }
    }, 50);

    this.fades.set(audio, timer);
  }
}
