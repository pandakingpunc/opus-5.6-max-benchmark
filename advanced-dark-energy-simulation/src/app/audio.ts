import type { FrameInfo } from "./engine";

/**
 * Evrenin sesi: uzay gerildikçe dalga boyu uzar, perde kalınlaşır.
 * Erken plazma nefesli bir hışırtı, karanlık enerji ağır bir vuru olarak duyulur.
 */
class Drone {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private voices: { osc: OscillatorNode; ratio: number }[] = [];
  private hiss!: GainNode;
  private hissFilter!: BiquadFilterNode;
  private pulse!: GainNode;
  private pulseOsc: OscillatorNode[] = [];
  private tone!: BiquadFilterNode;
  on = false;

  private build() {
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.ratio.value = 8;
    this.master.connect(limiter).connect(ctx.destination);

    // Yapay yankı: üstel sönen gürültü
    const len = Math.floor(ctx.sampleRate * 4.5);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const w = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
        lp += (w - lp) * 0.22;
        d[i] = lp;
      }
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.9;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.frequency.value = 700;
    this.tone.Q.value = 0.4;
    this.tone.connect(this.master);
    this.tone.connect(verb).connect(wet).connect(this.master);

    for (const [ratio, gain, detune, type] of [
      [0.5, 0.2, 0, "sine"],
      [1, 0.15, -4, "triangle"],
      [1.5, 0.075, 3, "sine"],
      [2, 0.05, 6, "sine"],
      [3, 0.02, -7, "sine"],
    ] as [number, number, number, OscillatorType][]) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = gain;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.035 + 0.021 * ratio;
      const depth = ctx.createGain();
      depth.gain.value = gain * 0.45;
      lfo.connect(depth).connect(g.gain);
      lfo.start();
      osc.connect(g).connect(this.tone);
      osc.start();
      this.voices.push({ osc, ratio });
    }

    const noise = ctx.createBufferSource();
    const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    noise.buffer = nb;
    noise.loop = true;
    this.hissFilter = ctx.createBiquadFilter();
    this.hissFilter.type = "bandpass";
    this.hissFilter.Q.value = 0.8;
    this.hiss = ctx.createGain();
    this.hiss.gain.value = 0;
    noise.connect(this.hissFilter).connect(this.hiss).connect(this.tone);
    noise.start();

    this.pulse = ctx.createGain();
    this.pulse.gain.value = 0;
    for (const f of [41.2, 41.75]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.connect(this.pulse);
      o.start();
      this.pulseOsc.push(o);
    }
    this.pulse.connect(this.tone);
  }

  async toggle(on = !this.on) {
    this.on = on;
    if (on && !this.ctx) this.build();
    if (!this.ctx) return;
    if (on) await this.ctx.resume();
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(on ? 0.5 : 0, now, on ? 1.2 : 0.25);
  }

  update(f: FrameInfo, playing: boolean) {
    const ctx = this.ctx;
    if (!ctx || !this.on) return;
    const now = ctx.currentTime;
    const a = Math.max(1e-4, f.now.a);
    const base = Math.max(27, Math.min(260, 82 * Math.pow(a, -0.2)));
    for (const v of this.voices) v.osc.frequency.setTargetAtTime(base * v.ratio, now, 0.5);
    const hot = Math.max(0, Math.min(1, (Math.log10(f.now.T) - 1.6) / 2));
    this.hiss.gain.setTargetAtTime(hot * 0.16, now, 0.4);
    this.hissFilter.frequency.setTargetAtTime(180 + 900 * hot, now, 0.4);
    this.pulse.gain.setTargetAtTime(Math.max(0, f.now.fde) * 0.2, now, 0.8);
    this.tone.frequency.setTargetAtTime(420 + 700 * hot + 260 * f.now.fm, now, 0.6);
    this.master.gain.setTargetAtTime(playing ? 0.5 : 0.2, now, 0.9);
  }
}

export const drone = new Drone();
