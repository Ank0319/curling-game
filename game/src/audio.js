// Synthesised rink sound: granite rumble, stone clacks, brush swish and a
// small crowd. No audio files, so the game stays a handful of text files
// and plays offline.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.brushGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = noise;

    const loop = (type, freq, q) => {
      const src = ctx.createBufferSource();
      src.buffer = noise; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
      const gain = ctx.createGain(); gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      return gain;
    };
    this.rumbleGain = loop('lowpass', 220, 0.6);   // stone on pebble
    this.brushGain = loop('bandpass', 2400, 0.8);  // broom on ice
  }

  setLevels(stoneSpeed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = this.muted ? 0 : Math.min(0.16, stoneSpeed * 0.022);
    const brush = this.muted ? 0 : sweeping * 0.09;
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.brushGain.gain.setTargetAtTime(brush, t, 0.05);
  }

  clack(impact) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600 + Math.random() * 900;
    filter.Q.value = 6;
    const gain = ctx.createGain();
    const level = Math.min(0.5, 0.08 + impact * 0.11);
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t, Math.random());
    src.stop(t + 0.16);
  }

  cheer(big = false) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(big ? 0.14 : 0.06, t + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 2.4 : 1.2));
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t); src.stop(t + 2.6);
  }

  tick() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.08);
  }
}
