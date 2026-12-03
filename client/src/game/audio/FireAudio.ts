export class FireAudio {
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;

  start(): void {
    if (this.context) {
      return;
    }

    const context = new AudioContext();
    const length = Math.floor(context.sampleRate * 2);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let crackle = 0;

    for (let index = 0; index < length; index += 1) {
      if (Math.random() < 0.0011) {
        crackle = (Math.random() * 2 - 1) * (0.35 + Math.random() * 0.65);
      }

      crackle *= 0.91;
      data[index] = (Math.random() * 2 - 1) * 0.035 + crackle * 0.2;
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2200;

    const gain = context.createGain();
    gain.gain.value = 0;

    source.connect(filter).connect(gain).connect(context.destination);
    source.start();

    this.context = context;
    this.source = source;
    this.gain = gain;
    void context.resume();
  }

  setVolume(volume: number): void {
    if (!this.context || !this.gain) {
      return;
    }

    const clamped = Math.max(0, Math.min(1, volume));
    this.gain.gain.setTargetAtTime(clamped * 0.16, this.context.currentTime, 0.15);
  }

  dispose(): void {
    if (this.source) {
      this.source.stop();
      this.source = null;
    }

    if (this.context) {
      void this.context.close();
      this.context = null;
    }

    this.gain = null;
  }
}
