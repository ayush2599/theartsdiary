// Short, non-musical paper foley. Created only after a user gesture; no network
// requests, loops, oscillator tones or background audio.
export class PageTurnSound {
  private context: AudioContext | null = null;
  private noise: AudioBuffer | null = null;
  private active = new Set<AudioBufferSourceNode>();
  private enabled = true;
  private disposed = false;
  private voice: GainNode | null = null;
  constructor() {
    try {
      this.enabled = localStorage.getItem("arts-diary-page-sound") !== "muted";
    } catch {
      /* Private browsing can deny storage. */
    }
  }
  get isEnabled() {
    return this.enabled;
  }
  async unlock() {
    if (this.disposed || !this.enabled) return;
    try {
      const Audio =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Audio) return;
      if (!this.context) {
        this.context = new Audio({ latencyHint: "interactive" });
        const frames = Math.floor(this.context.sampleRate * 0.6);
        this.noise = this.context.createBuffer(
          1,
          frames,
          this.context.sampleRate,
        );
        const data = this.noise.getChannelData(0);
        let seed = 67,
          previous = 0;
        for (let n = 0; n < frames; n++) {
          seed = (seed * 16807) % 2147483647;
          const white = (seed / 2147483647) * 2 - 1;
          previous = previous * 0.55 + white * 0.45;
          data[n] = previous;
        }
      }
      if (this.context.state === "suspended") await this.context.resume();
    } catch {
      /* Audio is optional; a denied context must never stop a page turn. */
    }
  }
  setEnabled(value: boolean) {
    this.enabled = value;
    try {
      localStorage.setItem(
        "arts-diary-page-sound",
        value ? "enabled" : "muted",
      );
    } catch {}
    if (!value) {
      this.active.forEach((source) => {
        try {
          source.stop();
        } catch {}
      });
      this.active.clear();
      this.voice?.disconnect();
      this.voice = null;
    } else void this.unlock();
  }
  play() {
    const context = this.context;
    if (context?.state === "suspended" && this.enabled && !this.disposed) {
      void context
        .resume()
        .then(() => {
          if (context.state === "running") this.play();
        })
        .catch(() => {});
      return;
    }
    if (
      this.disposed ||
      !this.enabled ||
      !context ||
      context.state !== "running" ||
      !this.noise
    )
      return;
    try {
      this.active.forEach((source) => {
        try {
          source.stop();
        } catch {}
      });
      this.active.clear();
      const source = context.createBufferSource();
      source.buffer = this.noise;
      source.playbackRate.value = 0.96 + Math.random() * 0.08;
      const high = context.createBiquadFilter();
      high.type = "highpass";
      high.frequency.value = 750;
      high.Q.value = 0.4;
      const low = context.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 5200;
      low.Q.value = 0.3;
      const gain = context.createGain(),
        now = context.currentTime;
      this.voice = gain;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.105, now + 0.055);
      gain.gain.exponentialRampToValueAtTime(0.035, now + 0.17);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.245);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      source.connect(high);
      high.connect(low);
      low.connect(gain);
      gain.connect(context.destination);
      this.active.add(source);
      source.onended = () => {
        this.active.delete(source);
        source.disconnect();
        high.disconnect();
        low.disconnect();
        gain.disconnect();
      };
      source.start();
      source.stop(now + 0.53);
    } catch {
      /* Muting or context suspension during a gesture is harmless. */
    }
  }
  dispose() {
    this.disposed = true;
    this.active.forEach((source) => {
      try {
        source.stop();
      } catch {}
    });
    this.active.clear();
    this.voice?.disconnect();
    this.voice = null;
    const context = this.context;
    this.context = null;
    this.noise = null;
    if (context) void context.close().catch(() => {});
  }
}
