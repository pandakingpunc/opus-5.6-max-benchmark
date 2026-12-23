/** Film oynatıcı: ses saatine kilitli gerçek zamanlı çizim, uyarlanır çözünürlük. */
import ComposerWorker from './audio/worker?worker&inline';
import type { FromWorker, ToWorker } from './audio/worker';
import { type Ctx, H, W, clamp, getLayerScale, makeCanvas, purgeLayers, setLayerScale } from './core';
import { WARM, renderFrame, renderPoster } from './film';
import { DURATION } from './script';

export type Phase = 'poster' | 'waiting' | 'playing' | 'paused' | 'ended';
export interface Snap {
  phase: Phase;
  time: number;
  /** müziğin bestelenme ilerlemesi 0..1 */
  music: number;
  /** ses hazır (ya da kullanılamıyor) */
  ready: boolean;
  silent: boolean;
  volume: number;
  muted: boolean;
  subs: boolean;
  voices: boolean;
}

const QUALITY = [1, 0.8, 0.62, 0.48];
/** 8 örneklik sessiz WAV */
const SILENCE = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA';

export class FilmPlayer {
  snap: Snap = { phase: 'poster', time: 0, music: 0, ready: false, silent: false, volume: 0.9, muted: false, subs: true, voices: true };
  wav: ArrayBuffer | null = null;

  private ctx: Ctx;
  private audio = new Audio();
  private worker: Worker | null = null;
  private url = '';
  private raf = 0;
  private base = 0;
  private baseAt = 0;
  private dirty = true;
  private lastEmit = 0;
  private box = { w: 0, h: 0 };
  private resizeTimer = 0;
  private ro: ResizeObserver;
  private q = 0;
  private gaps: number[] = [];
  private lastFrame = 0;
  private coolUntil = 0;
  /** son düşürmeden önceki kare aralığı; işe yaramadıysa geri alınır */
  private before = 0;
  private locked = false;
  private warmTimer = 0;
  private dead = false;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private canvas: HTMLCanvasElement,
    private host: HTMLElement,
    private onChange: (s: Snap) => void,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.audio.preload = 'auto';
    this.audio.volume = this.snap.volume;
    this.ro = new ResizeObserver(() => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.layout(), 120);
    });
    this.ro.observe(host);
    this.layout();
    this.startComposer();
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.resizeTimer);
    clearTimeout(this.warmTimer);
    this.ro.disconnect();
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.worker?.terminate();
    if (this.url) URL.revokeObjectURL(this.url);
  }

  /* ── ses ── */
  private startComposer() {
    let w: Worker;
    try {
      w = new ComposerWorker();
    } catch {
      this.noSound();
      return;
    }
    this.worker = w;
    w.onerror = () => this.noSound();
    w.onmessage = (e: MessageEvent<FromWorker>) => {
      const m = e.data;
      if (m.type === 'progress') this.set({ music: m.p });
      else this.useWav(m.wav);
    };
    w.postMessage({ type: 'compose' } satisfies ToWorker);
  }
  private noSound() {
    if (this.snap.ready) return;
    this.set({ ready: true, silent: true });
    if (this.snap.phase === 'waiting') this.begin();
  }
  private useWav(wav: ArrayBuffer) {
    const first = !this.wav;
    this.wav = wav;
    const old = this.url;
    this.url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
    const was = this.snap.phase === 'playing';
    const t = this.snap.time;
    this.audio.src = this.url;
    this.audio.load();
    if (old) URL.revokeObjectURL(old);
    if (first) {
      this.set({ ready: true });
      if (this.snap.phase === 'waiting') this.begin();
    } else {
      this.audio.currentTime = t;
      if (was) void this.audio.play().catch(() => {});
    }
  }

  /* ── denetimler ── */
  /** Kullanıcı tıklamasıyla çağrılır */
  play() {
    const p = this.snap.phase;
    if (p === 'playing' || p === 'waiting') return;
    if (!this.snap.ready) {
      // Safari: ses öğesi tıklama anında bir kez çalmalı, yoksa sonradan sessiz kalır
      this.audio.src = SILENCE;
      void this.audio.play().catch(() => {});
      this.set({ phase: 'waiting' });
      return;
    }
    if (p === 'poster' || p === 'ended') {
      this.set({ time: 0 });
      this.begin();
    } else this.resume();
  }
  private begin() {
    this.set({ phase: 'playing' });
    this.layout();
    this.resume();
  }
  private resume() {
    this.setBase(this.snap.time);
    this.lastFrame = 0;
    this.coolUntil = performance.now() + 2500;
    if (!this.snap.silent) {
      this.audio.muted = this.snap.muted;
      this.audio.currentTime = Math.min(this.snap.time, DURATION);
      this.audio.play().catch(() => {
        // tarayıcı sesi engellediyse film sessiz sürer
        this.set({ silent: true });
      });
    }
    this.set({ phase: 'playing' });
  }
  pause() {
    if (this.snap.phase !== 'playing') return;
    this.audio.pause();
    this.set({ phase: 'paused' });
    this.dirty = true;
  }
  toggle() {
    if (this.snap.phase === 'playing') this.pause();
    else this.play();
  }
  seek(t: number, scrubbing = false) {
    const time = clamp(t, 0, DURATION - 0.05);
    const p = this.snap.phase;
    if (p !== 'playing' && p !== 'paused') return;
    this.set({ time });
    this.setBase(time);
    this.dirty = true;
    if (!this.snap.silent && !scrubbing) this.audio.currentTime = time;
  }
  setVolume(v: number) {
    this.audio.volume = clamp(v);
    this.audio.muted = v <= 0;
    this.set({ volume: clamp(v), muted: v <= 0 });
  }
  setMuted(m: boolean) {
    this.audio.muted = m;
    this.set({ muted: m });
  }
  setSubs(s: boolean) {
    this.set({ subs: s });
    this.dirty = true;
  }
  setVoices(v: boolean) {
    this.set({ voices: v });
    this.worker?.postMessage({ type: 'mix', voices: v } satisfies ToWorker);
  }
  exit() {
    this.audio.pause();
    this.set({ phase: 'poster', time: 0 });
    this.layout();
  }

  private setBase(t: number) {
    this.base = t;
    this.baseAt = performance.now();
  }
  private set(p: Partial<Snap>) {
    this.snap = { ...this.snap, ...p };
    if (!this.dead) this.onChange(this.snap);
  }

  /* ── boyut ── */
  private get film() {
    return this.snap.phase === 'playing' || this.snap.phase === 'paused';
  }
  layout() {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    this.box = { w, h };
    const dpr = window.devicePixelRatio || 1;
    let cw = w;
    let ch = h;
    let pw: number;
    let ph: number;
    if (this.film) {
      const k = Math.min(w / W, h / H);
      cw = W * k;
      ch = H * k;
      pw = Math.round(Math.min(1920, Math.max(480, cw * dpr)) * QUALITY[this.q]);
      ph = Math.round((pw * 9) / 16);
    } else {
      const k = Math.min(dpr, 1.6, 2100 / Math.max(w, h));
      pw = Math.round(w * k);
      ph = Math.round(h * k);
    }
    this.canvas.style.width = `${Math.round(cw)}px`;
    this.canvas.style.height = `${Math.round(ch)}px`;
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    const s = this.film ? pw / W : Math.min(Math.max(pw / W, ph / H), 1.25);
    purgeLayers([s, getLayerScale()]);
    this.dirty = true;
    if (this.film) this.warm(s);
  }

  /** Planların arka planlarını önden hazırlar ki kesmelerde takılma olmasın */
  private warm(s: number) {
    clearTimeout(this.warmTimer);
    const c = makeCanvas(192, 108);
    const x = c.getContext('2d')!;
    const from = this.snap.time;
    const list = [...WARM.filter((t) => t >= from), ...WARM.filter((t) => t < from)];
    let i = 0;
    const next = () => {
      if (this.dead || i >= list.length || !this.film) return;
      const t0 = performance.now();
      setLayerScale(s);
      while (i < list.length && performance.now() - t0 < 9) renderFrame(c, x, list[i++], { thumb: true, subs: false });
      this.warmTimer = window.setTimeout(next, 28);
    };
    this.warmTimer = window.setTimeout(next, 60);
  }

  /* ── döngü ── */
  private loop = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.loop);
    if (!this.film) {
      // bekleme ekranı: 30 kare/sn yeter
      if (!this.dirty && (this.still || now - this.lastFrame < 32)) return;
      this.lastFrame = now;
      this.dirty = false;
      renderPoster(this.canvas, this.ctx, this.still ? 2 : now / 1000);
      return;
    }
    if (this.snap.phase === 'playing') {
      let t = this.base + (now - this.baseAt) / 1000;
      if (!this.snap.silent && !this.audio.paused) {
        const a = this.audio.currentTime;
        const e = a - t;
        if (Math.abs(e) > 0.12) {
          this.setBase(a);
          t = a;
        } else this.base += e * 0.04;
      } else if (!this.snap.silent) {
        // ses henüz başlamadı: görüntü onu bekler
        t = this.base;
        this.baseAt = now;
      }
      if (t >= DURATION - 0.06) {
        this.audio.pause();
        this.set({ phase: 'ended', time: 0 });
        this.layout();
        return;
      }
      this.snap = { ...this.snap, time: Math.max(0, t) };
      this.adapt(now);
      if (now - this.lastEmit > 180) {
        this.lastEmit = now;
        this.onChange(this.snap);
      }
    } else if (!this.dirty) return;
    this.dirty = false;
    renderFrame(this.canvas, this.ctx, this.snap.time, { subs: this.snap.subs, subScale: this.box.w < 640 ? 1.35 : 1 });
  };

  /** Kareler gecikiyorsa çözünürlüğü kademeli düşürür */
  private adapt(now: number) {
    if (this.lastFrame) this.gaps.push(now - this.lastFrame);
    this.lastFrame = now;
    if (this.gaps.length < 50) return;
    const mid = this.gaps.sort((a, b) => a - b)[25];
    this.gaps = [];
    if (this.locked || now < this.coolUntil) return;
    if (this.before && mid > this.before * 0.88) {
      // çözünürlük düşürmek hızlandırmadı (ör. 30 Hz ekran): geri al ve bırak
      this.q--;
      this.locked = true;
      this.layout();
      return;
    }
    this.before = 0;
    if (mid > 27 && this.q < QUALITY.length - 1) {
      this.before = mid;
      this.q++;
      this.coolUntil = now + 4000;
      this.layout();
    }
  }
}
