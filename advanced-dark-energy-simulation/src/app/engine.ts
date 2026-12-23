import { LOG_DENSITY_RANGE, type NBodyConfig } from "../nbody/pm";
import { startNBody } from "../nbody/runner";
import {
  Cosmology,
  densitiesOf,
  withoutDarkEnergy,
  type CosmoParams,
  type CosmoState,
} from "../physics/cosmology";
import { OrbitCamera } from "../render/camera";
import { Renderer, type ViewState } from "../render/renderer";
import { PRESETS } from "./presets";
import { T_LAST, T_START } from "./timeline";

export const SECONDS_PER_GYR = 3.15576e16;
const H_BOX = 0.674;
const SEED = 11;

export type ViewMode = "physical" | "comoving";

export interface UiState {
  params: CosmoParams;
  presetId: string | null;
  playing: boolean;
  speed: number;
  compare: boolean;
  view: ViewMode;
  plate: boolean;
  ended: boolean;
  /** Simülasyonun hesapladığı en ileri büyüme anı */
  readyD: number;
  simDone: boolean;
  started: boolean;
  seed: number;
  error: "webgl2" | "float-target" | "unknown" | null;
  /** Listede üzerine gelinen evren; çizelgede hayalet eğri olarak görünür */
  preview: CosmoParams | null;
}

export interface FrameInfo {
  t: number;
  /** Sona kalan süre (Gyr); son yoksa Infinity */
  remaining: number;
  now: CosmoState;
  /** Aynı anda, karanlık enerjisi olmayan ikiz evren */
  twin: CosmoState;
  buffering: boolean;
  /** Odakta 1 CSS pikselinin karşıladığı fiziksel uzunluk (Mpc) */
  mpcPerPx: number;
  split: number;
  exposure: number;
}

const reduced = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const smooth = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

class Engine {
  cosmology = new Cosmology(densitiesOf(PRESETS[0].params));
  twin = new Cosmology(withoutDarkEnergy(this.cosmology.d));
  readonly camera = new OrbitCamera();
  readonly info: FrameInfo = {
    t: T_START,
    remaining: Infinity,
    now: {} as CosmoState,
    twin: {} as CosmoState,
    buffering: false,
    mpcPerPx: 1,
    split: 0.5,
    exposure: 0,
  };

  private state: UiState = {
    params: PRESETS[0].params,
    presetId: "planck",
    playing: true,
    speed: 1,
    compare: false,
    view: "physical",
    plate: false,
    ended: false,
    readyD: 0,
    simDone: false,
    started: false,
    seed: SEED,
    error: null,
    preview: null,
  };
  private tween: { from: CosmoParams; to: CosmoParams; id: string | null; u: number } | null = null;
  private held = false;
  private lensX = 0;
  private lensY = 0;
  private readonly listeners = new Set<() => void>();
  private readonly frameListeners = new Set<(f: FrameInfo) => void>();

  private renderer: Renderer | null = null;
  private stopSim: (() => void) | null = null;
  private raf = 0;
  private last = 0;
  private seconds = 0;
  private viewMix = 0;
  private cssW = 1;
  private cssH = 1;
  boxMpc = 200 / H_BOX;
  private idleFrames = 0;

  // uyarlanır kalite
  private avg = 16;
  private adaptFrames = 0;
  private ceiling = 3_200_000;
  private floor = 160_000;
  private renderScale = 1;

  // ---------------------------------------------------------------- durum

  getState = () => this.state;
  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => {
      this.listeners.delete(f);
    };
  };
  onFrame(f: (i: FrameInfo) => void) {
    this.frameListeners.add(f);
    return () => {
      this.frameListeners.delete(f);
    };
  }
  private set(patch: Partial<UiState>) {
    this.state = { ...this.state, ...patch };
    this.idleFrames = 0;
    this.listeners.forEach((f) => f());
  }

  // ------------------------------------------------------------- yaşam döngüsü

  attach(canvas: HTMLCanvasElement) {
    if (!this.renderer || this.renderer.canvas !== canvas) {
      try {
        this.renderer = new Renderer(canvas);
      } catch (e) {
        const m = e instanceof Error ? e.message : "";
        if (import.meta.env.DEV) console.error(e);
        this.set({ error: m === "webgl2" || m === "float-target" ? m : "unknown" });
        this.start();
        return;
      }
      canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
      canvas.addEventListener("webglcontextrestored", () => {
        this.renderer = null;
        this.attach(canvas);
        this.resize();
      });
      this.simulate(this.state.seed);
    }
    this.start();
  }

  private start() {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  detach() {
    cancelAnimationFrame(this.raf);
  }

  private simulate(seed: number) {
    const r = this.renderer;
    if (!r) return;
    this.stopSim?.();
    const small = Math.min(screen.width, screen.height) < 700;
    const weak = r.software || small || (navigator.hardwareConcurrency ?? 8) <= 2;
    let mesh = weak ? 64 : 128;
    if (import.meta.env.DEV && location.hash.includes("mesh=128")) mesh = 128;
    const box = mesh === 128 ? 200 : 128;
    const steps = 28;
    const every = 2;
    const cfg: NBodyConfig = {
      mesh,
      box,
      seed,
      dMax: 2.2,
      steps,
      every,
      galaxies: mesh === 128 ? 9000 : 3600,
      dToday: 0.788,
    };
    this.boxMpc = box / H_BOX;
    if (weak) {
      r.count = r.software ? 140_000 : 260_000;
      this.ceiling = r.software ? 900_000 : 1_300_000;
      this.floor = 90_000;
    }
    const stepD = (cfg.dMax / steps) * every;
    r.beginSimulation(mesh, stepD, LOG_DENSITY_RANGE);
    this.set({ readyD: 0, simDone: false, started: false, seed });
    this.stopSim = startNBody(cfg, (m) => {
      if (m.type === "galaxies") r.setGalaxies(m.data);
      else if (m.type === "snapshot") {
        r.addSnapshot(m.data, m.scale, m.focus);
        this.set({ readyD: r.readyD, started: r.readyD > 0 });
      } else this.set({ simDone: true });
    });
  }

  resize() {
    const c = this.renderer?.canvas;
    if (!c || !this.renderer) return;
    const b = c.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return;
    this.cssW = b.width;
    this.cssH = b.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.renderScale;
    this.renderer.resize(b.width, b.height, dpr);
    this.idleFrames = 0;
  }

  /** Arayüzün kapladığı alanı dengelemek için sahne merkezini kaydırır (NDC) */
  setLensShift(x: number, y: number) {
    this.lensX = x;
    this.lensY = y;
    this.idleFrames = 0;
  }

  // --------------------------------------------------------------- eylemler

  setParams(params: CosmoParams, presetId: string | null = null) {
    this.tween = null;
    this.assign(params, presetId);
  }

  /** Bir evrenden ötekine yumuşak geçiş: eğri ve kader gözünüzün önünde bükülür */
  tweenTo(to: CosmoParams, id: string | null = null) {
    if (reduced()) return this.setParams(to, id);
    this.tween = { from: this.state.params, to, id, u: 0 };
    this.set({ presetId: id });
  }

  setPreview(preview: CosmoParams | null) {
    if (preview !== this.state.preview) this.set({ preview });
  }

  /** Zaman çizelgesi sürüklenirken saat durur */
  hold(on: boolean) {
    this.held = on;
  }

  private assign(params: CosmoParams, presetId: string | null) {
    const f = this.info;
    this.cosmology = new Cosmology(densitiesOf(params));
    this.twin = new Cosmology(withoutDarkEnergy(this.cosmology.d));
    const end = Math.min(this.cosmology.tEnd, T_LAST);
    if (f.t > end) f.t = end * 0.999;
    f.remaining = this.cosmology.tEnd - f.t;
    this.set({ params, presetId, ended: false });
  }

  applyPreset(id: string) {
    const p = PRESETS.find((q) => q.id === id);
    if (!p) return;
    this.tweenTo(p.params, id);
  }

  play(on = !this.state.playing) {
    if (on && this.state.ended) {
      this.info.t = T_START;
      this.info.remaining = this.cosmology.tEnd - T_START;
      this.set({ ended: false });
    }
    this.set({ playing: on });
  }

  restart() {
    this.info.t = T_START;
    this.info.remaining = this.cosmology.tEnd - T_START;
    this.set({ ended: false, playing: true });
  }

  seek(t: number) {
    const end = this.cosmology.tEnd;
    const c = Math.max(T_START, Math.min(t, T_LAST, Number.isFinite(end) ? end - 0.02 : T_LAST));
    this.info.t = c;
    this.info.remaining = end - c;
    this.idleFrames = 0;
    if (this.state.ended) this.set({ ended: false });
  }

  setSpeed(speed: number) {
    this.set({ speed });
  }
  setCompare(compare: boolean) {
    this.set({ compare });
  }
  setView(view: ViewMode) {
    this.set({ view });
  }
  setPlate(plate: boolean) {
    this.set({ plate });
  }
  setSplit(x: number) {
    this.info.split = Math.max(0.04, Math.min(0.96, x));
    this.idleFrames = 0;
  }
  newUniverse() {
    this.simulate(1 + Math.floor(Math.random() * 1e6));
    this.restart();
  }
  poke() {
    this.idleFrames = 0;
  }

  async capture(): Promise<Blob | null> {
    const r = this.renderer;
    if (!r) return null;
    this.draw();
    return new Promise((res) => r.canvas.toBlob(res, "image/png"));
  }

  // ------------------------------------------------------------------ saat

  private advance(dt: number) {
    const f = this.info;
    const c = this.cosmology;
    const kind = c.fate.kind;
    const v = this.state.speed;
    const violent = kind === "rip" || kind === "crunch";
    const near = kind === "rip" ? 1.4 : 0.3;

    if (violent && f.remaining < near) {
      // Son: zaman logaritmik olarak yavaşlar
      const tau = kind === "rip" ? (f.remaining > 0.02 ? 0.62 : 0.185) : 0.36;
      f.remaining *= Math.exp((-dt * Math.max(0.5, v)) / tau);
      f.t = c.tEnd - f.remaining;
      const limit = kind === "rip" ? 1e-20 / SECONDS_PER_GYR : 4e-7;
      if (f.remaining < limit) {
        f.remaining = 0;
        this.set({ playing: false, ended: true });
      }
      return;
    }
    let rate = Math.min(v, f.t / 0.42 + 1e-6);
    if (f.t > 18) rate *= 1 + (f.t - 18) / 9;
    if (violent) rate = Math.min(rate, (f.remaining / 0.62) * Math.max(0.5, v));
    f.t += rate * dt;
    f.remaining = c.tEnd - f.t;
    if (f.t >= T_LAST) {
      f.t = T_LAST;
      this.set({ playing: false, ended: true });
    }
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const ms = now - this.last;
    this.last = now;
    const dt = Math.min(ms / 1000, 0.1);
    const s = this.state;
    const r = this.renderer;

    if (this.tween) {
      const w = this.tween;
      w.u = Math.min(1, w.u + dt / 0.85);
      const e = w.u < 0.5 ? 4 * w.u ** 3 : 1 - (-2 * w.u + 2) ** 3 / 2;
      const mix = (a: number, b: number) => a + (b - a) * e;
      const done = w.u >= 1;
      if (done) this.tween = null;
      this.assign(
        done
          ? w.to
          : {
              H0: mix(w.from.H0, w.to.H0),
              Om: mix(w.from.Om, w.to.Om),
              Ode: mix(w.from.Ode, w.to.Ode),
              w0: mix(w.from.w0, w.to.w0),
              wa: mix(w.from.wa, w.to.wa),
            },
        w.id,
      );
    }

    const f = this.info;
    this.cosmology.at(f.t, f.now);
    this.twin.at(f.t, f.twin);
    const need = s.compare ? Math.max(f.now.D, f.twin.D) : f.now.D;
    f.buffering = r !== null && (!s.started || (!s.simDone && need > s.readyD + 1e-3));
    if (s.playing && !f.buffering && !this.held) {
      this.advance(dt);
      this.cosmology.at(f.t, f.now);
      this.twin.at(f.t, f.twin);
    }

    if (!r) {
      this.frameListeners.forEach((l) => l(f));
      return;
    }

    const cam = this.camera;
    const ease = 1 - Math.exp(-dt * 6);
    cam.shiftX = Math.abs(this.lensX - cam.shiftX) < 1e-4 ? this.lensX : cam.shiftX + (this.lensX - cam.shiftX) * ease;
    cam.shiftY = Math.abs(this.lensY - cam.shiftY) < 1e-4 ? this.lensY : cam.shiftY + (this.lensY - cam.shiftY) * ease;

    const target = s.view === "comoving" ? 1 : 0;
    const settled = Math.abs(target - this.viewMix) < 1e-3;
    this.viewMix = settled ? target : this.viewMix + (target - this.viewMix) * (1 - Math.exp(-dt * 4));

    this.camera.update(dt, s.playing && !reduced() ? 0.036 : 0);
    if (s.playing) this.seconds += dt;

    // Uzun pozlama tamamlandıysa GPU'yu dinlendir
    this.idleFrames = s.playing || !settled || this.camera.dragging ? 0 : this.idleFrames + 1;
    if (this.idleFrames < 260) this.draw();
    f.exposure = s.playing ? 0 : r.exposure;
    this.frameListeners.forEach((l) => l(f));
    if (s.started && document.visibilityState === "visible" && ms < 400) this.adapt(ms);
  };

  private adapt(ms: number) {
    const r = this.renderer!;
    this.avg += (ms - this.avg) * 0.1;
    if (++this.adaptFrames < 20) return;
    if (this.avg > 25) {
      if (r.count > this.floor) {
        r.count = Math.max(this.floor, Math.round(r.count * 0.7));
        this.ceiling = Math.max(this.floor, r.count);
      } else if (this.renderScale > 0.5 && this.avg > 33) {
        this.renderScale *= 0.8;
        this.resize();
      }
      this.adaptFrames = 0;
      this.avg = 18;
    } else if (this.avg < 18.4 && r.count < this.ceiling) {
      r.count = Math.min(this.ceiling, Math.round(r.count * 1.3));
      this.adaptFrames = 0;
    }
  }

  // ----------------------------------------------------------------- sahne

  /** Fiziksel görünümde bir eş-hareketli birimin sahnedeki boyu */
  private physicalScale(a: number, horizonBox: number) {
    const floor = 0.12 + 0.045 * Math.max(0, Math.min(4, Math.log10(a) + 5));
    let s = Math.hypot(1.3 * Math.pow(a, 0.62), floor);
    s = s / Math.pow(1 + Math.pow(s / 2.5, 5), 0.2);
    // Ufuk kutuya girince kamera ufka kilitlenir: gökadalar çizgiden dışarı akar
    const z = Number.isFinite(horizonBox) ? 0.34 / Math.max(horizonBox, 1e-5) : 0;
    return Math.min(2e4, Math.pow(Math.pow(s, 6) + Math.pow(z, 6), 1 / 6));
  }

  private viewOf(s: CosmoState, scale: number, remaining: number, kind: string): ViewState {
    const horizon = s.horizon / this.boxMpc;
    const rip = kind === "rip" && remaining < 3;
    const secs = remaining * SECONDS_PER_GYR;
    const tear = rip ? 1 - smooth(-1.9, 0.0, Math.log10(Math.max(remaining, 1e-9))) : 0;
    // Bağlı küme genişlemez; uzay onun çevresinde açılır
    let bound = Math.max(scale * Math.min(1, 1.35 / s.a), Math.min(scale, 0.95));
    if (tear > 0) bound *= Math.pow(10, tear * 3);
    const lt = Math.log10(s.T);
    const end = kind === "rip" && remaining < 1 ? smooth(-15.5, -19.5, Math.log10(Math.max(secs, 1e-30))) : 0;
    const crunchWhite = kind === "crunch" && remaining < 0.01 ? smooth(-4.2, -6.2, Math.log10(Math.max(remaining, 1e-9))) : 0;
    const fade = kind === "rip" && remaining < 1 ? smooth(-2.2, -9, Math.log10(Math.max(remaining, 1e-30))) : 0;
    return {
      D: s.D,
      a: s.a,
      scale,
      boundScale: bound,
      boundRadius: 0.011,
      balance: s.balance,
      push: Math.max(0, s.fde),
      horizon: rip ? Math.max(horizon, 0.34 / scale) : horizon,
      temperature: s.T,
      glow: smooth(2.75, 3.5, lt),
      starlight: (0.62 + 0.75 * Math.exp(-(((s.t - 3.5) / 4) ** 2))) / (1 + (Math.max(0, s.t - 24) / 75) ** 2),
      starAge: Math.max(0, Math.min(1, (s.t - 2) / 30)),
      white: reduced() ? 0 : crunchWhite * 0.9,
      black: Math.max(end, fade * 0.35, reduced() ? crunchWhite : 0),
    };
  }

  private draw() {
    const r = this.renderer;
    if (!r) return;
    const s = this.state;
    const f = this.info;
    const h = f.now.horizon / this.boxMpc;
    const phys = this.physicalScale(f.now.a, h);
    const mix = this.viewMix;
    const scale = Math.exp(Math.log(phys) * (1 - mix));
    const views = [this.viewOf(f.now, scale, f.remaining, this.cosmology.fate.kind)];
    if (s.compare) {
      const twinScale = Math.exp(Math.log((phys * f.twin.a) / f.now.a) * (1 - mix));
      views.push(this.viewOf(f.twin, twinScale, Infinity, "coast"));
    }
    const cam = this.camera.frame(this.cssW / this.cssH);
    const pxPerBox = ((0.5 * this.cssH) / cam.tanY) * (scale / cam.distance);
    f.mpcPerPx = (this.boxMpc * (mix > 0.5 ? 1 : f.now.a)) / pxPerBox;
    r.render({
      views,
      split: f.split,
      camera: cam,
      seconds: this.seconds,
      still: !s.playing,
      plate: s.plate,
    });
  }
}

export const engine = new Engine();
if (import.meta.env.DEV) (window as unknown as { engine: Engine }).engine = engine;
