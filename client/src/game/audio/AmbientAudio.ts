const TRACK_FILES = {
  bathed: "music/bathed-in-the-light.mp3",
  chill: "music/chill-wave.mp3",
  magic: "music/magic-forest.mp3",
} as const;

type TrackId = keyof typeof TRACK_FILES;

const ZONE_TRACKS: Readonly<Record<string, TrackId>> = {
  "entrance-hall": "bathed",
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

const MUSIC_VOLUME = 0.12;

export class AmbientAudio {
  private readonly tracks = new Map<TrackId, HTMLAudioElement>();
  private readonly fades = new Map<HTMLAudioElement, ReturnType<typeof setInterval>>();
  private currentId: TrackId = "bathed";
  private zoneId: string | null = null;
  private started = false;

  private ensureTracks(): void {
    if (this.tracks.size > 0) {
      return;
    }

    for (const [id, file] of Object.entries(TRACK_FILES)) {
      const audio = new Audio(`${import.meta.env.BASE_URL}audio/${file}`);
      audio.loop = true;
      audio.preload = "auto";
      audio.volume = id === this.currentId ? MUSIC_VOLUME : 0;
      this.tracks.set(id as TrackId, audio);
    }
  }

  start(): void {
    this.ensureTracks();
    const audio = this.tracks.get(this.currentId);

    if (!audio) {
      return;
    }

    audio.play().catch(() => undefined);
    this.started = true;
  }

  setZone(zoneId: string | null): void {
    if (zoneId === this.zoneId) {
      return;
    }

    this.zoneId = zoneId;
    const nextId = zoneId ? (ZONE_TRACKS[zoneId] ?? this.currentId) : this.currentId;

    if (nextId === this.currentId) {
      return;
    }

    this.ensureTracks();

    const previous = this.tracks.get(this.currentId);
    const next = this.tracks.get(nextId);

    if (!next) {
      return;
    }

    if (previous && previous !== next) {
      this.fade(previous, 0);
    }

    this.currentId = nextId;
    next.volume = this.started ? 0 : MUSIC_VOLUME;

    if (this.started) {
      next.play().catch(() => undefined);
      this.fade(next, MUSIC_VOLUME);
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

  private fade(audio: HTMLAudioElement, target: number): void {
    const existing = this.fades.get(audio);

    if (existing) {
      clearInterval(existing);
    }

    const start = audio.volume;
    const startedAt = performance.now();

    const timer = setInterval(() => {
      const progress = Math.min((performance.now() - startedAt) / 900, 1);
      audio.volume = start + (target - start) * progress;

      if (progress >= 1) {
        const active = this.fades.get(audio);

        if (active) {
          clearInterval(active);
          this.fades.delete(audio);
        }
      }
    }, 50);

    this.fades.set(audio, timer);
  }
}
