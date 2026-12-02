export class InteractionAudio {
  private context: AudioContext | null = null;

  start(): void {
    const context = this.ensureContext();

    if (context) {
      void context.resume();
    }
  }

  playDoor(): void {
    const context = this.ensureContext();

    if (!context) {
      return;
    }

    const now = context.currentTime;
    const creak = context.createOscillator();
    const creakFilter = context.createBiquadFilter();
    const creakGain = context.createGain();

    creak.type = "sawtooth";
    creak.frequency.setValueAtTime(170, now);
    creak.frequency.exponentialRampToValueAtTime(85, now + 0.34);
    creakFilter.type = "lowpass";
    creakFilter.frequency.value = 780;
    creakGain.gain.setValueAtTime(0.0001, now);
    creakGain.gain.exponentialRampToValueAtTime(0.12, now + 0.04);
    creakGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    creak.connect(creakFilter);
    creakFilter.connect(creakGain);
    creakGain.connect(context.destination);
    creak.start(now);
    creak.stop(now + 0.4);

    const thud = context.createOscillator();
    const thudGain = context.createGain();

    thud.type = "sine";
    thud.frequency.setValueAtTime(95, now + 0.3);
    thud.frequency.exponentialRampToValueAtTime(55, now + 0.46);
    thudGain.gain.setValueAtTime(0.0001, now + 0.3);
    thudGain.gain.exponentialRampToValueAtTime(0.1, now + 0.32);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    thud.connect(thudGain);
    thudGain.connect(context.destination);
    thud.start(now + 0.3);
    thud.stop(now + 0.5);
  }

  playClue(): void {
    const context = this.ensureContext();

    if (!context) {
      return;
    }

    const now = context.currentTime;

    for (const [frequency, delay] of [
      [659.25, 0],
      [987.77, 0.1],
    ] as const) {
      const tone = context.createOscillator();
      const gain = context.createGain();

      tone.type = "sine";
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.08, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.42);
      tone.connect(gain);
      gain.connect(context.destination);
      tone.start(now + delay);
      tone.stop(now + delay + 0.45);
    }
  }

  dispose(): void {
    if (this.context) {
      void this.context.close();
      this.context = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.context) {
      return this.context;
    }

    try {
      this.context = new AudioContext();
      return this.context;
    } catch {
      return null;
    }
  }
}
