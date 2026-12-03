interface ToneSpec {
  frequency: number;
  to?: number;
  type?: OscillatorType;
  delay?: number;
  duration: number;
  gain: number;
  attack?: number;
  filter?: number;
}

export class Sfx {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volume = 0.8;
  private lastHover = 0;

  unlock(): void {
    const context = this.ensure();

    if (context && context.state === "suspended") {
      void context.resume();
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));

    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.05);
    }
  }

  click(): void {
    this.tone({ frequency: 1400, to: 900, type: "triangle", duration: 0.06, gain: 0.06 });
    this.tone({ frequency: 2800, type: "sine", duration: 0.03, gain: 0.02 });
  }

  hover(): void {
    const now = performance.now();

    if (now - this.lastHover < 60) {
      return;
    }

    this.lastHover = now;
    this.tone({ frequency: 2200, type: "sine", duration: 0.04, gain: 0.012 });
  }

  tick(urgent = false): void {
    this.tone({
      frequency: urgent ? 1320 : 880,
      type: "square",
      duration: 0.07,
      gain: urgent ? 0.05 : 0.03,
      filter: 3000,
    });
  }

  go(): void {
    this.tone({ frequency: 660, type: "square", duration: 0.12, gain: 0.05, filter: 2600 });
    this.tone({
      frequency: 1320,
      type: "square",
      delay: 0.1,
      duration: 0.35,
      gain: 0.05,
      filter: 2600,
    });
  }

  vote(): void {
    this.tone({ frequency: 520, to: 780, type: "triangle", duration: 0.14, gain: 0.07 });
    this.tone({ frequency: 1040, type: "sine", delay: 0.06, duration: 0.18, gain: 0.03 });
  }

  reveal(): void {
    this.whoosh(0.6, 0.06);
    [392, 523.25, 659.25, 783.99].forEach((frequency, index) => {
      this.tone({
        frequency,
        type: "triangle",
        delay: 0.18 + index * 0.07,
        duration: 0.6,
        gain: 0.04,
      });
    });
  }

  stinger(): void {
    this.tone({ frequency: 110, to: 40, type: "sawtooth", duration: 1.4, gain: 0.12, filter: 600 });
    this.tone({
      frequency: 116.5,
      to: 42,
      type: "sawtooth",
      duration: 1.4,
      gain: 0.09,
      filter: 500,
    });
    this.tone({ frequency: 1661, type: "sine", duration: 1.1, gain: 0.025, attack: 0.02 });
    this.tone({ frequency: 1760, type: "sine", duration: 1.1, gain: 0.025, attack: 0.02 });
    this.burst(0.5, 0.18, 900);
  }

  elimination(loud: boolean): void {
    this.burst(loud ? 0.7 : 0.35, loud ? 0.22 : 0.08, 1400);
    this.tone({ frequency: 70, to: 30, type: "sine", duration: 0.9, gain: loud ? 0.3 : 0.12 });

    if (loud) {
      this.tone({
        frequency: 880,
        to: 220,
        type: "sawtooth",
        duration: 0.6,
        gain: 0.04,
        filter: 1800,
      });
    }
  }

  shot(): void {
    this.burst(0.25, 0.3, 4000);
    this.tone({ frequency: 160, to: 45, type: "sine", duration: 0.35, gain: 0.25 });
  }

  downed(): void {
    this.tone({ frequency: 440, to: 180, type: "triangle", duration: 0.5, gain: 0.08 });
  }

  revived(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      this.tone({ frequency, type: "sine", delay: index * 0.06, duration: 0.35, gain: 0.05 });
    });
  }

  pass(): void {
    this.whoosh(0.25, 0.08);
    this.tone({
      frequency: 300,
      to: 900,
      type: "square",
      duration: 0.12,
      gain: 0.03,
      filter: 2000,
    });
  }

  shove(): void {
    this.burst(0.15, 0.12, 700);
    this.tone({ frequency: 140, to: 70, type: "sine", duration: 0.2, gain: 0.15 });
  }

  tileCrack(): void {
    this.burst(0.18, 0.05, 2500);
  }

  alarm(): void {
    this.tone({ frequency: 740, type: "square", duration: 0.18, gain: 0.04, filter: 2000 });
    this.tone({
      frequency: 554,
      type: "square",
      delay: 0.2,
      duration: 0.18,
      gain: 0.04,
      filter: 2000,
    });
  }

  greenLight(): void {
    this.tone({ frequency: 523.25, type: "triangle", duration: 0.2, gain: 0.04 });
    this.tone({ frequency: 784, type: "triangle", delay: 0.08, duration: 0.25, gain: 0.04 });
  }

  finish(): void {
    [659.25, 783.99, 1046.5].forEach((frequency, index) => {
      this.tone({ frequency, type: "triangle", delay: index * 0.08, duration: 0.4, gain: 0.05 });
    });
  }

  victory(): void {
    const chord = [261.63, 329.63, 392, 523.25];
    chord.forEach((frequency, index) => {
      this.tone({
        frequency,
        type: "sawtooth",
        delay: index * 0.12,
        duration: 2.4,
        gain: 0.03,
        filter: 1800,
        attack: 0.08,
      });
    });
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, index) => {
      this.tone({
        frequency,
        type: "triangle",
        delay: 0.5 + index * 0.09,
        duration: 0.8,
        gain: 0.04,
      });
    });
  }

  defeat(): void {
    [392, 349.23, 311.13, 261.63].forEach((frequency, index) => {
      this.tone({
        frequency,
        type: "sawtooth",
        delay: index * 0.3,
        duration: 0.8,
        gain: 0.04,
        filter: 900,
      });
    });
  }

  door(): void {
    this.tone({ frequency: 170, to: 85, type: "sawtooth", duration: 0.36, gain: 0.1, filter: 780 });
    this.tone({ frequency: 95, to: 55, type: "sine", delay: 0.3, duration: 0.18, gain: 0.1 });
  }

  clue(): void {
    this.tone({ frequency: 659.25, type: "sine", duration: 0.42, gain: 0.08 });
    this.tone({ frequency: 987.77, type: "sine", delay: 0.1, duration: 0.42, gain: 0.08 });
  }

  whoosh(duration = 0.5, gain = 0.08): void {
    const context = this.ensure();
    const buffer = this.noiseBuffer();

    if (!context || !this.master || !buffer) {
      return;
    }

    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(3200, now + duration);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(gain, now + duration * 0.6);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(envelope).connect(this.master);
    source.start(now);
    source.stop(now + duration + 0.05);
  }

  private burst(duration: number, gain: number, cutoff: number): void {
    const context = this.ensure();
    const buffer = this.noiseBuffer();

    if (!context || !this.master || !buffer) {
      return;
    }

    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * 0.1), now + duration);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(gain, now);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(envelope).connect(this.master);
    source.start(now);
    source.stop(now + duration + 0.05);
  }

  private tone(spec: ToneSpec): void {
    const context = this.ensure();

    if (!context || !this.master) {
      return;
    }

    const start = context.currentTime + (spec.delay ?? 0);
    const end = start + spec.duration;
    const oscillator = context.createOscillator();
    oscillator.type = spec.type ?? "sine";
    oscillator.frequency.setValueAtTime(spec.frequency, start);

    if (spec.to) {
      oscillator.frequency.exponentialRampToValueAtTime(spec.to, end);
    }

    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(spec.gain, start + (spec.attack ?? 0.01));
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);

    if (spec.filter) {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = spec.filter;
      oscillator.connect(filter).connect(envelope);
    } else {
      oscillator.connect(envelope);
    }

    envelope.connect(this.master);
    oscillator.start(start);
    oscillator.stop(end + 0.05);
  }

  private noiseBuffer(): AudioBuffer | null {
    const context = this.ensure();

    if (!context) {
      return null;
    }

    if (!this.noise) {
      const length = Math.floor(context.sampleRate * 1);
      this.noise = context.createBuffer(1, length, context.sampleRate);
      const data = this.noise.getChannelData(0);

      for (let index = 0; index < length; index += 1) {
        data[index] = Math.random() * 2 - 1;
      }
    }

    return this.noise;
  }

  private ensure(): AudioContext | null {
    if (this.context) {
      return this.context;
    }

    if (typeof AudioContext === "undefined") {
      return null;
    }

    try {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.volume;
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 4;
      this.master.connect(compressor).connect(this.context.destination);
      return this.context;
    } catch {
      return null;
    }
  }
}

export const sfx = new Sfx();
