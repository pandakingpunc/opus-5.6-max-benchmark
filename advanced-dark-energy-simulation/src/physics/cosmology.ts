/**
 * Kozmolojik arka plan çözücüsü.
 *
 * Friedmann ivme denklemi + doğrusal büyüme denklemi, RK4 ile kozmik zamanda
 * birlikte integre edilir. Zamanda çalışmak (a yerine) dönüş noktasını ve
 * büzülen evrenleri de sorunsuz geçmeyi sağlar.
 *
 * Karanlık enerji: CPL parametrizasyonu  w(a) = w0 + wa (1 - a)
 */

/** (1 km/s/Mpc)^-1, milyar yıl cinsinden */
export const HUBBLE_GYR = 977.7922216807891;
export const C_KMS = 299792.458;
export const T_CMB = 2.7255;
/** Fotonlar + 3 hafif nötrino türü */
const OMEGA_R_H2 = 4.183e-5;
/** Bu zamandan (Gyr) sonrası saklanmaz; yalnızca son belirlenir */
const T_STORE = 230;

export interface CosmoParams {
  H0: number;
  Om: number;
  Ode: number;
  w0: number;
  wa: number;
}

export interface Densities {
  H0: number;
  or: number;
  om: number;
  ok: number;
  ode: number;
  w0: number;
  wa: number;
}

export type FateKind = "freeze" | "coast" | "rip" | "crunch";

export interface CosmoEvents {
  recombination: number | null;
  firstStars: number | null;
  accelStart: number | null;
  accelStop: number | null;
  deTakeover: number | null;
  today: number | null;
  turnaround: number | null;
}

export interface CosmoState {
  /** Gyr */
  t: number;
  a: number;
  /** km/s/Mpc, büzülürken negatif */
  H: number;
  /** Doğrusal büyüme çarpanı; madde çağında D → a */
  D: number;
  /** Sıcaklık, K */
  T: number;
  fr: number;
  fm: number;
  fde: number;
  w: number;
  /** ä > 0 */
  accelerating: boolean;
  /** Olay ufkunun eş-hareketli yarıçapı, Mpc */
  horizon: number;
  /** log10( ρm / |1+3w|ρde ): yerel çekim / itme dengesi */
  balance: number;
}

export const omegaRadiation = (H0: number) => OMEGA_R_H2 / ((H0 / 100) * (H0 / 100));

export function densitiesOf(p: CosmoParams): Densities {
  const or = omegaRadiation(p.H0);
  let ok = 1 - p.Om - p.Ode - or;
  if (Math.abs(ok) < 2e-4) ok = 0;
  return { H0: p.H0, or, om: p.Om, ok, ode: p.Ode, w0: p.w0, wa: p.wa };
}

/** Aynı başlangıç, aynı madde, ama karanlık enerji hiç var olmamış. */
export const withoutDarkEnergy = (d: Densities): Densities => ({ ...d, ode: 0 });

export function deDensity(a: number, w0: number, wa: number) {
  if (w0 === -1 && wa === 0) return 1;
  return Math.exp(Math.min(680, -3 * (1 + w0 + wa) * Math.log(a) - 3 * wa * (1 - a)));
}

export const wOf = (a: number, w0: number, wa: number) => w0 + wa * (1 - a);

/** E²(a) = H²(a) / H0² */
export function E2(d: Densities, a: number) {
  const i = 1 / a;
  const i2 = i * i;
  return d.or * i2 * i2 + d.om * i2 * i + d.ok * i2 + (d.ode === 0 ? 0 : d.ode * deDensity(a, d.w0, d.wa));
}

export interface Fate {
  kind: FateKind;
  /** Evren geçmişte sonsuz yoğunluğa hiç ulaşmamış (Büyük Patlama yok) */
  bounce: boolean;
}

/** Evrenin kaderini E²'nin işaretinden okur; ODE çözmeden, hızlı. */
export function classify(d: Densities): Fate {
  let bounce = false;
  for (let i = 1; i <= 140; i++) {
    if (E2(d, Math.exp(-i * 0.05)) < 0) {
      bounce = true;
      break;
    }
  }
  for (let i = 1; i <= 260; i++) {
    if (E2(d, Math.exp(i * 0.05)) < 0) return { kind: "crunch", bounce };
  }
  if (d.ode > 1e-6) {
    if (d.wa > 1e-6 || (Math.abs(d.wa) <= 1e-6 && d.w0 < -1 - 1e-6)) return { kind: "rip", bounce };
    if (Math.abs(d.wa) <= 1e-6 && d.w0 < -1 / 3) return { kind: "freeze", bounce };
  }
  return { kind: "coast", bounce };
}

export class Cosmology {
  readonly d: Densities;
  readonly fate: Fate;
  /** Son (yırtılma ya da çöküş) zamanı; yoksa Infinity */
  readonly tEnd: number;
  readonly tMax: number;
  readonly events: CosmoEvents;
  readonly aMax: number;
  readonly aMin: number;

  private readonly t: Float64Array;
  private readonly a: Float64Array;
  private readonly v: Float64Array;
  private readonly D: Float64Array;
  private readonly P: Float64Array;
  private readonly X: Float64Array;
  private readonly n: number;
  private readonly unit: number;
  private readonly xInf: number;
  private hint = 0;

  constructor(d: Densities) {
    this.d = d;
    this.fate = classify(d);
    this.unit = HUBBLE_GYR / d.H0;
    const { or, om, ok, ode, w0, wa } = d;

    // --- başlangıç koşulları
    let a: number;
    let v: number;
    let D: number;
    let P: number;
    let tau = 0;
    if (this.fate.bounce) {
      let lo = 1;
      let hi = 1;
      for (let i = 1; i <= 140; i++) {
        const x = Math.exp(-i * 0.05);
        if (E2(d, x) < 0) {
          lo = x;
          break;
        }
        hi = x;
      }
      for (let i = 0; i < 60; i++) {
        const m = 0.5 * (lo + hi);
        if (E2(d, m) < 0) lo = m;
        else hi = m;
      }
      a = hi * (1 + 1e-9);
      v = 0;
      D = a;
      P = 0;
    } else {
      a = 1e-5;
      v = a * Math.sqrt(E2(d, a));
      if (om > 0) {
        const s = Math.sqrt(om * a + or);
        tau = (2 / (3 * om * om)) * ((om * a - 2 * or) * s + 2 * or * Math.sqrt(or));
        D = a + (2 / 3) * (or / om); // Mészáros çözümü
      } else {
        tau = (a * a) / (2 * Math.sqrt(or));
        D = a;
      }
      P = v;
    }
    this.aMin = a;

    const ta: number[] = [];
    const aa: number[] = [];
    const va: number[] = [];
    const Da: number[] = [];
    const Pa: number[] = [];
    const Xa: number[] = [];
    let X = 0;

    const lambda = w0 === -1 && wa === 0;
    // k = (ȧ, ä, Ḋ, D̈, Ẋ)
    const k = new Float64Array(5);
    const rhs = (a_: number, v_: number, D_: number, P_: number) => {
      const i = 1 / a_;
      const i2 = i * i;
      const de = ode === 0 ? 0 : lambda ? -2 * ode : (1 + 3 * wOf(a_, w0, wa)) * ode * deDensity(a_, w0, wa);
      k[0] = v_;
      k[1] = -0.5 * a_ * (2 * or * i2 * i2 + om * i2 * i + de);
      k[2] = P_;
      k[3] = -2 * v_ * i * P_ + 1.5 * om * i2 * i * D_;
      k[4] = i;
    };

    const ev: CosmoEvents = {
      recombination: null,
      firstStars: null,
      accelStart: null,
      accelStop: null,
      deTakeover: null,
      today: null,
      turnaround: null,
    };
    const cross = (t0: number, t1: number, f0: number, f1: number) => (t0 + ((t1 - t0) * f0) / (f0 - f1)) * this.unit;

    let tEnd = Infinity;
    let aMax = a;
    let prevAcc = NaN;
    let prevDom = NaN;
    const eps = 0.02;

    for (let step = 0; step < 60000; step++) {
      rhs(a, v, D, P);
      const acc = k[1];
      const dom = ode > 0 ? ode * deDensity(a, w0, wa) - om / (a * a * a) : -1;
      const store = tau * this.unit <= T_STORE;
      if (store) {
        ta.push(tau * this.unit);
        aa.push(a);
        va.push(v);
        Da.push(D);
        Pa.push(P);
        Xa.push(X);
      }
      if (a > aMax) aMax = a;

      const h = eps * Math.min(a / Math.max(Math.abs(v), 1e-12), Math.sqrt(a / Math.max(Math.abs(acc), 1e-12)), 1.6);

      const k0 = k.slice();
      rhs(a + 0.5 * h * k0[0], v + 0.5 * h * k0[1], D + 0.5 * h * k0[2], P + 0.5 * h * k0[3]);
      const k1 = k.slice();
      rhs(a + 0.5 * h * k1[0], v + 0.5 * h * k1[1], D + 0.5 * h * k1[2], P + 0.5 * h * k1[3]);
      const k2 = k.slice();
      rhs(a + h * k2[0], v + h * k2[1], D + h * k2[2], P + h * k2[3]);
      const s = h / 6;
      const na = a + s * (k0[0] + 2 * k1[0] + 2 * k2[0] + k[0]);
      let nv = v + s * (k0[1] + 2 * k1[1] + 2 * k2[1] + k[1]);
      D += s * (k0[2] + 2 * k1[2] + 2 * k2[2] + k[2]);
      P += s * (k0[3] + 2 * k1[3] + 2 * k2[3] + k[3]);
      X += s * (k0[4] + 2 * k1[4] + 2 * k2[4] + k[4]);
      if (!(na > 0) || !Number.isFinite(na)) {
        tEnd = tau * this.unit;
        break;
      }
      // Dönüş noktasından uzaktayken enerji kısıtını koru
      const e2 = E2(d, na);
      if (nv > 0 && e2 > 0 && nv * nv > 0.02 * na * na * (Math.abs(ok) / (na * na) + Math.abs(ode) + 0.01)) {
        nv = na * Math.sqrt(e2);
      }

      const t0 = tau;
      tau += h;
      if (!Number.isNaN(prevAcc)) {
        if (ev.accelStart === null && prevAcc < 0 && acc >= 0) ev.accelStart = cross(t0 - h, t0, prevAcc, acc);
        if (ev.accelStart !== null && ev.accelStop === null && prevAcc > 0 && acc <= 0)
          ev.accelStop = cross(t0 - h, t0, prevAcc, acc);
        if (ev.deTakeover === null && prevDom < 0 && dom >= 0) ev.deTakeover = cross(t0 - h, t0, prevDom, dom);
      }
      prevAcc = acc;
      prevDom = dom;
      if (ev.turnaround === null && v > 0 && nv <= 0) ev.turnaround = cross(t0, tau, v, nv);
      const pass = (target: number) => a < target && na >= target;
      if (nv > 0) {
        if (ev.recombination === null && pass(1 / 1090)) ev.recombination = cross(t0, tau, a - 1 / 1090, na - 1 / 1090);
        if (ev.firstStars === null && pass(1 / 21)) ev.firstStars = cross(t0, tau, a - 1 / 21, na - 1 / 21);
      }
      a = na;
      v = nv;

      if (v < 0 && a < 2e-5) {
        tEnd = tau * this.unit;
        break;
      }
      const H = v / a;
      if (this.fate.kind === "rip" && a > 1 && H > 3e4) {
        const w = wa > 1e-6 ? -1e3 : w0;
        tEnd = (tau + 2 / (3 * Math.abs(1 + w) * H)) * this.unit;
        break;
      }
      if (!store && (this.fate.kind === "freeze" || this.fate.kind === "coast")) break;
      if (!store && this.fate.kind === "rip" && wa <= 1e-6) {
        tEnd = (tau + 2 / (3 * Math.abs(1 + w0) * H)) * this.unit;
        break;
      }
    }

    this.t = Float64Array.from(ta);
    this.a = Float64Array.from(aa);
    this.v = Float64Array.from(va);
    this.D = Float64Array.from(Da);
    this.P = Float64Array.from(Pa);
    this.X = Float64Array.from(Xa);
    this.n = ta.length;
    this.tEnd = tEnd;
    this.tMax = Math.min(tEnd, this.t[this.n - 1]);
    this.aMax = aMax;

    // Olay ufku: ∫ c dt / a, sonsuza (ya da sona) dek
    const e = this.n - 1;
    const Hl = this.v[e] / this.a[e];
    if (this.fate.kind === "freeze" || (this.fate.kind === "rip" && wa <= 1e-6)) {
      const nn = 1.5 * (1 + w0);
      this.xInf = this.X[e] + 1 / (this.a[e] * Hl * (1 - nn));
    } else if (this.fate.kind === "rip") {
      this.xInf = this.X[e] + 1 / (this.a[e] * Hl);
    } else if (this.fate.kind === "crunch" && Number.isFinite(tEnd)) {
      this.xInf = X;
    } else {
      this.xInf = Infinity;
    }

    if (this.aMin < 1 && this.aMax >= 1) ev.today = this.timeOfA(1);
    this.events = ev;
  }

  private locate(t: number) {
    const T = this.t;
    let i = this.hint;
    if (i < this.n - 1 && T[i] <= t && t < T[i + 1]) return i;
    let lo = 0;
    let hi = this.n - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (T[m] <= t) lo = m;
      else hi = m;
    }
    i = lo;
    this.hint = i;
    return i;
  }

  private static hermite(u: number, h: number, y0: number, y1: number, d0: number, d1: number) {
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * d0 + (3 * u2 - 2 * u3) * y1 + (u3 - u2) * h * d1;
  }

  /** Yalnızca a(t); grafikler için hızlı yol */
  scale(t: number) {
    if (t <= this.t[0]) return this.a[0];
    if (t >= this.t[this.n - 1]) return this.a[this.n - 1];
    const i = this.locate(t);
    const h = (this.t[i + 1] - this.t[i]) / this.unit;
    const u = (t - this.t[i]) / (this.t[i + 1] - this.t[i]);
    return Math.max(1e-6, Cosmology.hermite(u, h, this.a[i], this.a[i + 1], this.v[i], this.v[i + 1]));
  }

  /** Genişleme kolunda a'ya ulaşılan an */
  timeOfA(a: number): number | null {
    if (a > this.aMax || a < this.aMin) return null;
    let lo = this.t[0];
    let hi = this.events?.turnaround ?? this.t[this.n - 1];
    if (this.events === undefined) {
      // kurucu içinden çağrı: a'nın ilk kez aşıldığı aralığı bul
      for (let i = 1; i < this.n; i++) {
        if (this.a[i] >= a) {
          lo = this.t[i - 1];
          hi = this.t[i];
          break;
        }
      }
    }
    for (let i = 0; i < 60; i++) {
      const m = 0.5 * (lo + hi);
      if (this.scale(m) < a) lo = m;
      else hi = m;
    }
    return 0.5 * (lo + hi);
  }

  at(t: number, out: CosmoState = {} as CosmoState): CosmoState {
    const { d } = this;
    const last = this.n - 1;
    const tc = Math.min(Math.max(t, this.t[0]), this.t[last]);
    const i = Math.min(this.locate(tc), last - 1);
    const dt = this.t[i + 1] - this.t[i];
    const h = dt / this.unit;
    const u = (tc - this.t[i]) / dt;
    const a = Math.max(1e-6, Cosmology.hermite(u, h, this.a[i], this.a[i + 1], this.v[i], this.v[i + 1]));
    const v = this.v[i] + u * (this.v[i + 1] - this.v[i]);
    const D = Cosmology.hermite(u, h, this.D[i], this.D[i + 1], this.P[i], this.P[i + 1]);
    const X = Cosmology.hermite(u, h, this.X[i], this.X[i + 1], 1 / this.a[i], 1 / this.a[i + 1]);
    const i1 = 1 / a;
    const rr = d.or * i1 * i1 * i1 * i1;
    const rm = d.om * i1 * i1 * i1;
    const rde = d.ode === 0 ? 0 : d.ode * deDensity(a, d.w0, d.wa);
    const w = wOf(a, d.w0, d.wa);
    const sum = rr + rm + Math.abs(rde) || 1;
    const push = -(1 + 3 * w) * rde;
    out.t = t;
    out.a = a;
    const e2 = rr + rm + d.ok * i1 * i1 + rde;
    out.H = Math.sign(v || 1) * Math.sqrt(Math.max(0, e2)) * d.H0;
    out.D = D;
    out.T = T_CMB / a;
    out.fr = rr / sum;
    out.fm = rm / sum;
    out.fde = rde / sum;
    out.w = w;
    out.accelerating = push > 2 * rr + rm;
    out.horizon = Number.isFinite(this.xInf) ? Math.max(0, this.xInf - X) * (C_KMS / d.H0) : Infinity;
    out.balance = push > 0 ? Math.log10(rm / push) : 6;
    return out;
  }
}
