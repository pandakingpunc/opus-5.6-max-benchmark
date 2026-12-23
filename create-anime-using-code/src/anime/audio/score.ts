/**
 * Film müziği ve efektler. 75 BPM, La minör / Do majör.
 * Ana tema Fa–Sol–Mim–Lam yürüyüşü üzerinde; aksiyonda Düyek usulü darbuka,
 * Karaltı'da Hicaz motifi, sakin anlarda müzik kutusu, ney ve kanun.
 */
import { BAR, CUES, DURATION, type Who, sayLen } from '../script';
import {
  SR,
  type Voice,
  bass,
  biq,
  boom,
  choir,
  clang,
  clearCache,
  crash,
  drip,
  dum,
  filt,
  glide,
  gullCry,
  heart,
  horn,
  kanun,
  mbox,
  meow,
  ney,
  piano,
  purr,
  reverb,
  rnd,
  shaker,
  shatter,
  speak,
  stac,
  step,
  strings,
  swell,
  taiko,
  tek,
  thunder,
  urnd,
  whoosh,
} from './dsp';

const N = Math.ceil((DURATION + 0.4) * SR);
const BEAT = 0.8;
const at = (bar: number, beat = 0) => bar * BAR + beat * BEAT;
type Note = [number, number, number];

/** Ana tema: ilk cümle */
const A: Note[] = [
  [0, 1.5, 69], [1.5, 0.5, 72], [2, 1, 76], [3, 1, 74],
  [4, 1.5, 74], [5.5, 0.5, 71], [6, 1, 67], [7, 1, 71],
  [8, 1.5, 71], [9.5, 0.5, 74], [10, 1, 79], [11, 1, 76],
  [12, 2, 76], [14, 1, 72], [15, 1, 69],
];
/** İkinci cümle, son iki ölçü hariç */
const B1: Note[] = [
  [0, 1.5, 77], [1.5, 0.5, 76], [2, 1, 74], [3, 1, 69],
  [4, 1.5, 74], [5.5, 0.5, 72], [6, 1, 71], [7, 1, 67],
];
const B2ask: Note[] = [[8, 1, 72], [9, 1, 76], [10, 1.5, 79], [11.5, 0.5, 83], [12, 1, 80], [13, 1, 76], [14, 2, 71]];

interface Ch {
  b: number;
  n: number[];
}
const CH: Record<string, Ch> = {
  F: { b: 41, n: [57, 60, 64, 65] },
  G: { b: 43, n: [55, 59, 62, 67] },
  Em: { b: 40, n: [55, 59, 62, 64] },
  Am: { b: 45, n: [57, 60, 64, 67] },
  Dm: { b: 38, n: [57, 60, 62, 65] },
  C: { b: 36, n: [55, 60, 64, 67] },
  C9: { b: 36, n: [55, 59, 62, 64] },
  E: { b: 40, n: [56, 59, 62, 64] },
};

export interface Stems {
  L: Float32Array;
  R: Float32Array;
  /** karakter sesleri (tek kanal) */
  V: Float32Array;
}

export function compose(onProgress: (p: number) => void): Stems {
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const S = new Float32Array(N);
  const V = new Float32Array(N);

  const put = (b: Float32Array, t: number, g: number, pan = 0, send = 0.2) => {
    const i0 = Math.round(t * SR);
    const a = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
    const gl = g * Math.cos(a) * 1.15;
    const gr = g * Math.sin(a) * 1.15;
    const gs = g * send;
    const n = Math.min(b.length, N - i0);
    for (let i = Math.max(0, -i0); i < n; i++) {
      const v = b[i];
      L[i0 + i] += v * gl;
      R[i0 + i] += v * gr;
      S[i0 + i] += v * gs;
    }
  };

  /* ── çalgı kısayolları ── */
  const P = (t: number, m: number, d: number, v = 0.5, pan = 0) => put(piano(m, d), t, v * 0.34, pan, 0.24);
  const M = (t: number, m: number, v = 0.5, pan = 0, len = 2.2) => put(mbox(m, len), t, v * 0.26, pan, 0.45);
  const K = (t: number, m: number, v = 0.5, pan = 0.3, len = 1.7) => put(kanun(m, len), t, v * 0.34, pan, 0.24);
  const ST = (t: number, ns: number[], d: number, v: number, o: Parameters<typeof strings>[2] = {}) =>
    ns.forEach((m) => {
      put(strings(m, d, { ...o, seed: 0 }), t, v * 0.115, -0.6, 0.32);
      put(strings(m, d, { ...o, seed: 1 }), t, v * 0.115, 0.6, 0.32);
    });
  const CO = (t: number, ns: number[], d: number, v: number, k: 'a' | 'o' = 'a', a = 0.8, r = 1.1) =>
    ns.forEach((m, i) => put(choir(m, d, k, a, r), t, v * 0.15, i % 2 ? 0.45 : -0.45, 0.55));
  const BS = (t: number, m: number, d: number, v = 0.5, dr = 0) => put(bass(m, d, dr), t, v * 0.34, 0, 0.05);
  const TK = (t: number, v = 0.7, k = 0) => put(taiko(k), t, v * 0.75, k ? 0.2 : -0.1, 0.24);
  const SC = (t: number, m: number, v = 0.5, br = 0.6, pan = 0) => put(stac(m, br), t, v * 0.26, pan, 0.22);
  /** Yaylılarla ezgi, iki oktav */
  const LEAD = (t0: number, ns: Note[], beat: number, v: number, o: { oct?: number; a?: number; br?: number; dbl?: boolean } = {}) =>
    ns.forEach(([b, d, m]) => {
      const x = m + (o.oct ?? 0);
      const len = d * beat * 0.96;
      ST(t0 + b * beat, o.dbl === false ? [x] : [x, x - 12], len, v, { a: o.a ?? 0.07, r: 0.28, br: o.br ?? 0.65 });
    });
  const arp8 = (t: number, c: Ch, v: number, step8 = 0.4, n = 8, pan = -0.15) => {
    const p = [c.b + 12, c.n[0], c.n[1], c.n[2], c.n[3], c.n[2], c.n[1], c.n[0]];
    for (let i = 0; i < n; i++) P(t + i * step8, p[i % 8], step8 * 2.2, v * (i % 4 ? 0.8 : 1), pan + 0.05 * (i % 3));
  };
  const gliss = (t: number, len: number, n: number, up: boolean, v: number, lo = 72) => {
    const sc = [0, 2, 4, 7, 9];
    for (let i = 0; i < n; i++) {
      const k = up ? i : n - 1 - i;
      M(t + (len * i) / n, lo + sc[k % 5] + 12 * Math.floor(k / 5), v * (0.6 + 0.4 * (i / n)), -0.6 + 1.2 * (i / n), 1.1);
    }
  };
  const twinkles = (t0: number, t1: number, n: number, v: number, lo = 84) => {
    const sc = [0, 4, 7, 9, 12, 16, 19];
    for (let i = 0; i < n; i++) M(t0 + (t1 - t0) * urnd(), lo + sc[Math.floor(urnd() * 7)], v * (0.4 + 0.6 * urnd()), rnd() * 0.8, 1.2);
  };

  /* ════════ 0–4: DEDEMİN MASALI ════════ */
  (['F', 'G', 'Em', 'Am'] as const).forEach((c, i) => {
    ST(at(i), [CH[c].b, ...CH[c].n.slice(0, 3)], BAR, 0.34 + i * 0.08, { a: 1.3, r: 1.3, br: 0.12 });
    BS(at(i), CH[c].b - 12, BAR, 0.26);
    if (i > 1) CO(at(i), CH[c].n.slice(1, 3), BAR, 0.3, 'o', 1.2, 1.2);
  });
  A.forEach(([b, , m]) => M(at(0, b + 0.5), m + 12, 0.62, b % 2 ? 0.2 : -0.15, 2.6));
  gliss(7.0, 1.0, 16, false, 0.3, 79);
  put(whoosh(1.4, 1800, 700, 1.2), 6.9, 0.18, 0.2, 0.5);

  /* ════════ 4–6: BAŞLIK ════════ */
  ST(at(4), [43, 55, 60, 62], 1.6, 0.5, { a: 0.9, r: 0.3, br: 0.3 });
  put(whoosh(1.7, 500, 4200, 1.4, 0.9), 12.8, 0.6, -0.4, 0.4);
  put(swell(1.6), 12.8, 0.24, 0, 0.3);
  gliss(13.2, 1.2, 14, true, 0.42, 72);
  put(crash(3.6), 14.4, 0.24, 0, 0.4);
  put(boom(), 14.4, 0.5, 0, 0.3);
  TK(14.4, 0.6);
  ST(14.4, [36, 48, 55, 60, 64, 67, 71, 74], 2.9, 0.62, { a: 0.06, r: 1.3, br: 0.55 });
  CO(14.4, [60, 64, 67, 71], 2.8, 0.62, 'a', 0.12, 1.4);
  [72, 76, 79, 83, 84, 88, 91, 95, 96].forEach((m, i) => M(14.4 + i * 0.2, m, 0.62 - i * 0.03, i % 2 ? 0.4 : -0.4, 2.6));
  P(14.4, 36, 3, 0.8);
  P(14.4, 48, 3, 0.7);
  ST(17.4, [41, 57, 60, 64], 1.8, 0.42, { a: 0.5, r: 1.2, br: 0.2 });
  twinkles(15.4, 18.4, 14, 0.22);

  /* ════════ 6–14: GÜN BATIMI, ÇATI ════════ */
  const dusk = ['F', 'G', 'Em', 'Am', 'Dm', 'G', 'C9', 'E'] as const;
  dusk.forEach((c, i) => {
    const t = at(6 + i);
    const q = i < 3 ? 1 : i < 6 ? 0.72 : 0.62;
    arp8(t, CH[c], 0.42 * q);
    ST(t, CH[c].n, BAR, 0.44 * q, { a: 0.7, r: 0.9, br: 0.22 });
    BS(t, CH[c].b, BAR * 0.9, 0.5 * q);
    if (i < 4) {
      // kanun süslemesi + hafif daf
      const k = [CH[c].n[2] + 12, CH[c].n[3] + 12, CH[c].n[1] + 24, CH[c].n[3] + 12];
      k.forEach((m, j) => K(t + BEAT * (2 + j * 0.5), m, 0.3 * q, 0.42));
      if (i < 3) {
        put(dum(), t, 0.22, -0.1, 0.25);
        put(tek(), t + BEAT * 1.5, 0.1, 0.2, 0.3);
        put(dum(), t + BEAT * 2, 0.15, -0.1, 0.25);
        put(tek(1), t + BEAT * 3, 0.1, 0.25, 0.3);
      }
    }
  });
  put(ney(A.map(([b, d, m]): Note => [b, d, m]), BEAT), at(6), 0.15, -0.08, 0.42);
  B1.forEach(([b, d, m]) => P(at(10, b), m, d * BEAT, 0.56, 0.12));
  B2ask.forEach(([b, d, m]) => P(at(10, b), m, d * BEAT, 0.5, 0.12));
  [96, 100, 103].forEach((m, i) => M(29.72 + i * 0.12, m, 0.5, 0.1, 2.6));
  // martılar, vapur, kedi
  put(gullCry(0), 19.9, 0.075, -0.6, 0.35);
  put(gullCry(1), 22.6, 0.06, 0.5, 0.35);
  put(gullCry(0), 25.0, 0.07, 0.7, 0.35);
  put(gullCry(1), 27.2, 0.06, -0.3, 0.4);
  put(gullCry(0), 31.6, 0.035, 0.8, 0.5);
  put(gullCry(1), 41.6, 0.025, -0.8, 0.5);
  put(horn(), 21.0, 0.26, 0.25, 0.5);
  put(horn(1.8), 36.6, 0.07, -0.5, 0.8);
  put(purr(1.2), 33.8, 0.34, 0.25, 0.08);
  put(meow(0.5, 420, 1.25), 33.75, 0.07, 0.25, 0.15);

  /* ════════ 14–16: YILDIZ SÖNÜYOR ════════ */
  ST(at(14), [76, 83], 2.1, 0.3, { a: 0.5, r: 0.12, br: 0.2 });
  for (let i = 0; i < 12; i++) M(45.85 + i * 0.09 + urnd() * 0.03, 95 + Math.round(rnd()), 0.26 * urnd() + 0.08, rnd() * 0.2, 0.4);
  put(whoosh(0.8, 2600, 260, 1.4, 0.12), 46.92, 0.4, 0, 0.5);
  P(46.95, 33, 3.4, 0.62);
  P(46.95, 45, 3.4, 0.3);
  put(heart(), 48.35, 0.6, 0, 0.1);
  put(heart(), 49.15, 0.5, 0, 0.1);
  put(heart(), 50.3, 0.62, 0, 0.1);
  ST(48.2, [88, 89], 3, 0.13, { a: 0.9, r: 0.4, br: 0.3 });

  /* ════════ 16–18: HEPSİ SÖNÜYOR ════════ */
  ST(at(16), [33, 45, 52], 5.3, 0.62, { a: 2, r: 0.12, br: 0.2 });
  ST(53.4, [57, 58, 63], 3.1, 0.46, { a: 2.6, r: 0.08, br: 0.5 });
  CO(53.6, [69, 70], 3.0, 0.32, 'o', 2.6, 0.08);
  for (let i = 0; i < 78; i++) {
    const u = i / 78;
    M(52.15 + 4.35 * u ** 0.75 + urnd() * 0.05, Math.round(100 - u * 38 + rnd() * 3), 0.2 + 0.1 * urnd(), rnd() * 0.85, 0.5);
  }
  put(swell(2.2), 54.4, 0.2, 0, 0.3);
  M(56.8, 91, 0.6, 0.2, 2.6);
  M(57.2, 91, 0.42, 0.2, 2.6);

  /* ════════ 18–20: DÜŞÜŞ ════════ */
  for (let i = 0; i < 22; i++) M(57.7 + i * 0.08, 91 + (i % 2), 0.1 + 0.013 * i, 0.1 * rnd(), 0.5);
  put(heart(), 58.0, 0.5, 0, 0.1);
  put(heart(), 58.7, 0.62, 0, 0.1);
  put(heart(), 59.2, 0.7, 0, 0.1);
  put(glide(1.95, 2700, 430, { air: 0.5, trem: 13 }), 59.4, 0.085, -0.1, 0.5);
  put(whoosh(2.0, 3200, 260, 1.1, 0.75), 59.4, 0.62, -0.3, 0.35);
  for (let i = 0; i < 19; i++) SC(59.45 + i * 0.1, 88 - [0, 1, 4, 5, 7, 8, 11, 12, 13, 16, 17, 19, 20, 23, 24, 25, 28, 29, 31][i], 0.42, 0.7, -0.2 + 0.02 * i);
  put(whoosh(1.2, 260, 2600, 1.1, 0.88), 61.35, 0.9, 0.3, 0.3);
  put(swell(1.1), 61.4, 0.32, 0.2, 0.3);
  put(boom(), 62.5, 1.0, 0.2, 0.4);
  put(crash(3.2), 62.5, 0.42, 0.25, 0.4);
  put(shatter(26, 1.4, 520, 3000), 62.5, 0.4, 0.3, 0.3);
  TK(62.5, 1.0);
  twinkles(62.7, 65.4, 24, 0.32, 79);

  /* ════════ 20–22: SAKSIDAKİ YILDIZ ════════ */
  const pz: [number, number][] = [[0, 48], [1, 64], [2, 55], [3, 64], [4, 53], [5, 65], [6, 56], [7, 65], [8, 48], [9, 67]];
  pz.forEach(([i, m]) => {
    K(65.6 + i * 0.4, m, 0.36, -0.2, 0.5);
    if (i % 2) M(65.6 + i * 0.4, m + 24, 0.2, 0.3, 0.9);
  });
  [43, 45, 47, 48, 50].forEach((m, i) => {
    K(67.15 + i * 0.27, m, 0.42, 0.4, 0.4);
    put(step(i % 3), 67.15 + i * 0.27, 0.16, 0.4, 0.15);
  });
  ST(69.1, [71, 74, 77], 0.6, 0.3, { a: 0.5, r: 0.05, br: 0.4 });
  put(whoosh(0.42, 5200, 1500, 0.8, 0.16), 69.72, 0.75, -0.1, 0.3);
  put(shatter(30, 1.3, 2200, 7800), 69.76, 0.26, 0, 0.4);
  gliss(69.78, 0.5, 12, true, 0.36, 84);
  put(meow(0.42, 640, 1.4, 0.05), 69.86, 0.2, 0.4, 0.2);

  /* ════════ 22–25.5: ZERRE ════════ */
  for (const [t, c, d] of [[70.4, CH.F, 3.2], [73.6, CH.G, 1.6]] as [number, Ch, number][]) {
    ST(t, c.n, d, 0.42, { a: 0.6, r: 0.8, br: 0.2 });
    CO(t, c.n.slice(1, 3), d, 0.26, 'a', 0.9, 0.9);
    BS(t, c.b, d, 0.36);
    const p = [c.n[0], c.n[1], c.n[2], c.n[3], c.n[2] + 12, c.n[3], c.n[2], c.n[1]];
    for (let i = 0; i < d / 0.2; i++) M(t + i * 0.2, p[i % 8] + 12, 0.26, i % 2 ? 0.45 : -0.45, 1.4);
  }
  A.slice(0, 4).forEach(([b, , m]) => M(75.2 + b * 0.72, m + 12, 0.52, 0, 2));
  ST(75.2, CH.C.n, 2.9, 0.32, { a: 0.5, r: 0.3, br: 0.2 });
  arp8(75.2, CH.C, 0.26, 0.4, 7);
  ST(78.2, [38, 39, 50], 3.4, 0.62, { a: 0.7, r: 0.4, br: 0.3 });
  CO(78.3, [50, 56, 57], 3.2, 0.6, 'o', 0.8, 0.5);
  TK(78.4, 0.6, 1);
  TK(80.0, 0.7, 1);
  put(whoosh(3.0, 1800, 180, 1.2, 0.6), 78.4, 0.36, 0.3, 0.4);

  /* ════════ 25.5–28: YOLA ÇIKIŞ ════════ */
  for (const [t, c] of [[81.6, CH.F], [84.8, CH.G]] as [number, Ch][]) {
    arp8(t, c, 0.42);
    ST(t, c.n, BAR, 0.44, { a: 0.4, r: 0.6, br: 0.3 });
    BS(t, c.b, BAR, 0.5);
    TK(t, 0.34);
    TK(t + 1.6, 0.26, 1);
  }
  LEAD(81.6, A.slice(0, 8), BEAT, 0.46, { a: 0.16, br: 0.45 });
  ST(88.0, [40, ...CH.E.n], 1.5, 0.55, { a: 0.2, r: 0.12, br: 0.5 });
  [64, 68, 71, 76, 80, 83].forEach((m, i) => K(88.5 + i * 0.1, m, 0.5, 0.2, 1));
  TK(88.8, 0.6);
  TK(89.2, 0.72);

  /* ════════ 28–32: KARALTI ════════ */
  put(glide(3.8, 260, 36, { h2: 0.6, curve: 0.8 }), 90.0, 0.17, 0, 0.3);
  for (let i = 0; i < 44; i++) put(tek(2), 90.1 + 4.0 * (i / 44) + urnd() * 0.06, 0.05 + 0.05 * urnd(), -0.9 + 1.8 * (i / 44), 0.4);
  ST(90.4, [26, 38, 39], 8.6, 0.8, { a: 2.4, r: 0.4, br: 0.28 });
  CO(92.2, [50, 51, 56], 6.6, 0.72, 'o', 2.6, 0.5);
  put(whoosh(4, 90, 340, 0.8, 0.8), 92.0, 1.0, 0, 0.3);
  put(boom(), 92.8, 0.62, 0, 0.4);
  TK(92.8, 0.8);
  TK(94.4, 0.9);
  put(boom(), 94.55, 1.05, 0, 0.45);
  put(thunder(), 94.55, 0.62, -0.2, 0.35);
  put(crash(3.6), 94.55, 0.32, 0, 0.45);
  CO(94.55, [74, 75, 80], 2.4, 0.62, 'a', 0.05, 1.3);
  for (let i = 0; i < 5; i++) TK(95.2 + i * 0.8, 0.62 + i * 0.06, i % 2);
  [38, 39, 42, 43, 42, 39, 38, 38].forEach((m, i) => ST(96.0 + i * 0.4, [m, m + 12], 0.36, 0.7, { a: 0.04, r: 0.16, br: 0.6 }));
  ST(99.2, [86, 87], 1.5, 0.26, { a: 1.1, r: 0.05, br: 0.7 });
  for (let i = 0; i < 4; i++) put(heart(), 99.25 + i * 0.38, 0.6 + i * 0.06, 0, 0.1);
  put(crash(2), 100.76, 0.3, 0, 0.3);
  TK(100.76, 1);
  put(boom(), 100.76, 0.5, 0, 0.3);
  for (let i = 0; i < 12; i++) put(tek(i % 2), 101.2 + i * 0.1, 0.1 + 0.026 * i, i % 2 ? 0.3 : -0.3, 0.2);
  for (let i = 0; i < 6; i++) TK(101.6 + i * 0.133, 0.4 + 0.1 * i, i % 2);
  put(swell(1.2), 101.2, 0.36, 0, 0.3);
  put(meow(0.5, 520, 1.3), 101.9, 0.12, -0.4, 0.2);
  onProgress(0.16);

  /* ════════ KOVALAMACA: 1,6 sn'lik ölçüler, Düyek usulü ════════ */
  const drums = (t: number, v: number, fill = false) => {
    const s = 0.2;
    for (const i of [0, 4]) put(dum(), t + i * s, 0.6 * v, -0.08, 0.14);
    for (const i of [1, 3, 6]) put(tek(), t + i * s, 0.34 * v, 0.16, 0.16);
    for (const i of [2.5, 5, 5.5, 7, 7.5]) put(tek(1), t + i * s, 0.13 * v, -0.28, 0.16);
    for (let i = 0; i < 16; i++) put(shaker(), t + i * 0.1, (i % 2 ? 0.05 : 0.09) * v, 0.4, 0.05);
    TK(t, 0.72 * v);
    TK(t + 4 * s, 0.56 * v, 1);
    if (fill) for (let i = 0; i < 6; i++) TK(t + 1.0 + i * 0.1, (0.3 + i * 0.09) * v, i % 2);
  };
  const ost = (t: number, c: Ch, v: number, br = 0.6) => {
    const r = c.b + 12;
    const p = [r, r + 7, r + 12, r + 7, c.n[1] + 0, r + 12, r + 7, r + 12];
    for (let i = 0; i < 8; i++) {
      SC(t + i * 0.2, p[i], v * (i % 4 ? 0.8 : 1.15), br, -0.35);
      SC(t + i * 0.2 + 0.1, p[(i + 2) % 8] + 12, v * 0.42, br, 0.35);
    }
    for (let i = 0; i < 8; i++) BS(t + i * 0.2, c.b - (i % 4 === 3 ? 0 : 12), 0.16, 0.6 * v * 1.5, 1);
  };
  const HM = [81, 80, 77, 76, 74, 72, 71, 69];
  const runDown = (t: number, v: number, sh = 0) => HM.forEach((m, i) => K(t + i * 0.1, m + sh, v, 0.35, 0.8));
  const mot: Record<string, Note[]> = {
    Am: [[0, 1, 76], [1, 0.5, 76], [1.5, 0.5, 77], [2, 1, 76], [3, 1, 72]],
    F: [[0, 1, 74], [1, 0.5, 72], [1.5, 0.5, 74], [2, 1, 72], [3, 1, 69]],
    G: [[0, 1, 71], [1, 0.5, 71], [1.5, 0.5, 72], [2, 1, 74], [3, 1, 71]],
    E: [[0, 1, 68], [1, 1, 71], [2, 1, 76], [3, 1, 80]],
  };
  const C0 = 102.4;
  const prog = ['Am', 'Am', 'Am', 'F', 'G', 'E', 'Am', 'F', '-', 'Am', 'F', 'E'];
  prog.forEach((c, i) => {
    if (c === '-') return;
    const t = C0 + i * 1.6;
    const v = i < 2 ? 0.78 : i > 8 ? 1.05 : 0.95;
    if (i === 7) {
      // Simit'in çığlığı için bando susar
      for (const q of [0, 4]) put(dum(), t + q * 0.2, 0.5, -0.08, 0.14);
      for (const q of [1, 3]) put(tek(), t + q * 0.2, 0.3, 0.16, 0.16);
      TK(t, 0.7);
      mot.F.slice(0, 3).forEach(([b, d, m]) => ST(t + b * 0.4, [m, m - 12], d * 0.38, 0.62, { a: 0.03, r: 0.1, br: 0.75 }));
      return;
    }
    drums(t, v, i === 5 || i === 10);
    ost(t, CH[c], 0.5 * v);
    if (i >= 2) {
      LEAD(t, mot[c], 0.4, 0.62 * v, { a: 0.03, br: 0.8 });
      mot[c].forEach(([b, , m]) => K(t + b * 0.4, m, 0.32, 0.3, 0.9));
    }
    if (i === 1 || i === 5) runDown(t + 0.8, 0.42);
    if (i > 8) CO(t, [CH[c].n[1], CH[c].n[2] + 0], 1.5, 0.5, 'o', 0.1, 0.2);
  });
  for (let t = 102.5; t < 121; t += 0.345) if (t < 111.9 || t > 116.9) put(step(Math.floor(t * 3) % 3), t, 0.12, 0, 0.1);
  put(crash(2.4), C0, 0.3, 0, 0.3);
  put(meow(1.75, 560, 1.75, 0.06, 0.1), 114.5, 0.4, 0, 0.3);
  put(crash(1.6), 114.44, 0.2, 0, 0.3);
  put(tek(), 116.4, 0.4, 0, 0.4);
  put(tek(1), 116.6, 0.4, 0.2, 0.4);
  put(crash(2.4), 116.8, 0.32, 0, 0.3);
  for (const t of [104.6, 108.3, 110.4, 113.2, 117.6, 119.4]) put(whoosh(0.7, 260, 1100, 1, 0.55), t, 0.5, -0.6, 0.2);
  for (const t of [117.3, 118.9, 119.9]) put(shatter(10, 0.8, 380, 1600), t, 0.24, -0.5, 0.2);
  put(swell(1.6), 120.0, 0.4, 0, 0.3);
  put(whoosh(1.2, 300, 2400, 1, 0.8), 120.5, 0.6, 0, 0.3);
  onProgress(0.3);

  /* ════════ 38–40: SIÇRAYIŞ ════════ */
  put(boom(), 121.6, 0.95, 0, 0.5);
  put(crash(4), 121.6, 0.2, 0, 0.6);
  ST(121.6, [41, 53, 60, 64, 67], 3.4, 0.4, { a: 0.5, r: 1, br: 0.25 });
  CO(121.6, [65, 69, 72, 76], 3.3, 0.6, 'a', 0.4, 1.1);
  [81, 88, 84, 91].forEach((m, i) => P(122.0 + i * 0.8, m, 1.6, 0.4, 0.2));
  put(heart(), 122.4, 0.42, 0, 0.1);
  put(heart(), 124.0, 0.42, 0, 0.1);
  ST(124.8, [43, 55, 62, 67, 71], 2.6, 0.46, { a: 0.4, r: 0.4, br: 0.35 });
  CO(124.8, [67, 71, 74, 79], 2.6, 0.55, 'a', 0.4, 0.5);
  put(whoosh(1.9, 200, 1600, 0.8, 0.85), 126.1, 0.7, 0, 0.4);
  gliss(126.6, 1.4, 24, true, 0.42, 60);
  put(swell(1.6), 126.4, 0.44, 0, 0.3);

  /* ════════ 40–42: IŞIK YOLU ════════ */
  put(crash(3.6), 128, 0.4, 0, 0.4);
  put(boom(), 128, 0.6, 0, 0.3);
  (['F', 'G', 'Em', 'Am'] as const).forEach((c, i) => {
    const t = 128 + i * 1.6;
    drums(t, 0.72, i === 3);
    ST(t, [CH[c].b, ...CH[c].n], 1.55, 0.5, { a: 0.05, r: 0.25, br: 0.5 });
    CO(t, CH[c].n.slice(1), 1.5, 0.46, 'a', 0.08, 0.3);
    BS(t, CH[c].b - 12, 0.75, 0.8, 0.4);
    BS(t + 0.8, CH[c].b, 0.7, 0.7, 0.4);
    const p = [...CH[c].n, CH[c].n[1] + 12, CH[c].n[2] + 12, CH[c].n[3], CH[c].n[2]];
    for (let q = 0; q < 16; q++) M(t + q * 0.1, p[q % 8] + 12, 0.24, q % 2 ? 0.5 : -0.5, 0.8);
  });
  LEAD(128, A, 0.4, 0.74, { oct: 12, a: 0.03, br: 0.75 });
  A.forEach(([b, , m]) => K(128 + b * 0.4, m + 12, 0.34, 0.25, 1));
  for (let t = 128.4; t < 134; t += 0.333) M(t, 91 + (Math.floor(t * 3) % 3) * 2, 0.14, 0.1, 0.5);

  /* ════════ 42–46: KULE, YÜZLEŞME ════════ */
  put(boom(), 134.4, 0.8, 0, 0.4);
  ST(134.4, [26, 38, 45], 12.6, 0.72, { a: 0.8, r: 0.3, br: 0.3 });
  const hic = [50, 51, 54, 55, 54, 51, 50, 48, 50];
  hic.forEach((m, i) => ST(134.8 + i * 0.8, [m, m - 12], 0.76, 0.66, { a: 0.09, r: 0.3, br: 0.55 }));
  hic.slice(0, 4).forEach((m, i) => put(ney([[0, 1, m + 24]], 0.8), 134.8 + i * 0.8, 0.05, 0.4, 0.8));
  for (let i = 0; i < 6; i++) TK(134.4 + i * 1.6, 0.8, i % 2);
  for (const [t, v] of [[135.5, 0.6], [137.45, 0.85], [139.6, 0.5], [143.2, 0.4]]) put(thunder(3.4), t, v * 0.7, rnd() * 0.5, 0.35);
  put(boom(), 137.5, 0.7, 0, 0.4);
  CO(137.5, [62, 63, 69], 3.2, 0.72, 'a', 0.08, 1);
  CO(140.8, [50, 57, 58], 3.4, 0.6, 'o', 0.5, 0.4);
  [57, 59, 60, 62, 64, 65, 68, 69].forEach((m, i) => ST(144.2 + i * 0.36, [m, m + 12], 0.34, 0.42 + 0.05 * i, { a: 0.03, r: 0.12, br: 0.7 }));
  for (let i = 0; i < 7; i++) TK(144.8 + i * 0.4 - (i > 4 ? (i - 4) * 0.2 : 0), 0.5 + 0.06 * i, i % 2);
  put(swell(1.2), 146.0, 0.36, 0, 0.3);
  onProgress(0.42);

  /* ════════ 46–48: KALKAN ════════ */
  (['Am', 'F', 'E'] as const).forEach((c, i) => {
    const t = 147.2 + i * 1.6;
    drums(t, 1, i === 2);
    ost(t, CH[c], 0.56, 0.8);
    CO(t, CH[c].n.slice(0, 3), 1.5, 0.52, 'o', 0.06, 0.2);
    LEAD(t, mot[c], 0.4, 0.56, { a: 0.03, br: 0.85 });
  });
  put(whoosh(0.9, 500, 3000, 1.2, 0.7), 147.7, 0.5, 0, 0.4);
  put(clang(5), 147.95, 0.2, 0, 0.5);
  gliss(147.9, 0.5, 10, true, 0.4, 76);
  [148.8, 149.6, 150.4, 151.2].forEach((t, i) => {
    put(whoosh(0.36, 300, 1600, 0.9, 0.9), t - 0.34, 0.8, 0.5, 0.2);
    put(boom(), t, 0.72, 0.1, 0.35);
    put(clang([0, 3, 1, 7][i]), t, 0.34, 0.15, 0.5);
    put(crash(1.6), t, 0.3, 0.1, 0.3);
    TK(t, 1);
  });
  put(whoosh(0.5, 200, 2000, 0.9, 0.92), 151.52, 1, 0.4, 0.2);
  put(boom(), 152.0, 1.2, 0, 0.5);
  put(shatter(70, 2.4), 152.0, 0.6, 0, 0.5);
  put(crash(3), 152.0, 0.5, 0, 0.4);
  put(glide(1.4, 1900, 300, { air: 0.3 }), 152.1, 0.09, -0.5, 0.5);

  /* ════════ 48–51: SÖNÜŞ VE KARAR ════════ */
  ST(153.6, [33, 45], 5.6, 0.4, { a: 1.2, r: 0.5, br: 0.15 });
  [69, 72, 76, 74, 74, 71].forEach((m, i) => M(154.0 + i * 0.78 + i * i * 0.02, m + 12, 0.5 - 0.055 * i, 0.05, 2.6));
  ST(154.4, [57, 64], 3.8, 0.24, { a: 1.4, r: 0.6, br: 0.12 });
  put(heart(), 158.4, 0.6, 0, 0.15);
  put(heart(), 159.2, 0.7, 0, 0.15);
  put(heart(), 159.9, 0.8, 0, 0.15);
  [69, 72, 76, 79, 81, 84].forEach((m, i) => P(158.8 + i * 0.4, m, 1.6, 0.42 + 0.06 * i, 0));
  ST(159.2, [41, 53, 60, 65, 69], 2.0, 0.55, { a: 1.5, r: 0.2, br: 0.4 });
  ST(161.2, [43, 55, 62, 67, 71, 74], 2.0, 0.8, { a: 0.5, r: 0.1, br: 0.7 });
  CO(159.6, [65, 69, 72], 1.6, 0.4, 'a', 1.2, 0.3);
  CO(161.2, [67, 71, 74, 79], 2.0, 0.7, 'a', 0.4, 0.1);
  for (let i = 0; i < 16; i++) TK(160.0 + 3.2 * (1 - (1 - i / 16) ** 1.5), 0.24 + 0.045 * i, i % 2);
  put(swell(2.6), 160.6, 0.5, 0, 0.3);
  gliss(161.6, 1.5, 22, true, 0.4, 64);

  /* ════════ 51–53: PARLA! ════════ */
  TK(163.2, 1);
  put(crash(2.4), 163.2, 0.4, 0, 0.3);
  ST(163.2, [40, 52, 59, 64, 68, 71], 1.15, 0.85, { a: 0.03, r: 0.06, br: 0.8 });
  put(whoosh(1.25, 180, 3600, 0.8, 0.95), 163.2, 0.9, 0, 0.3);
  for (let i = 0; i < 11; i++) TK(163.3 + i * 0.1, 0.4 + 0.05 * i, i % 2);
  put(boom(), 164.4, 1.35, 0, 0.5);
  put(boom(), 164.42, 0.9, 0.2, 0.4);
  put(crash(4.6), 164.4, 0.7, 0, 0.5);
  put(thunder(4.4), 164.4, 0.8, 0, 0.4);
  (['Am', 'F', 'C', 'G'] as const).forEach((c, i) => {
    const t = 164.4 + i * 1.2;
    ST(t, [CH[c].b - 12, CH[c].b, ...CH[c].n, CH[c].n[1] + 12, CH[c].n[2] + 12], 1.18, 0.86, { a: 0.03, r: 0.2, br: 0.85 });
    CO(t, [...CH[c].n.slice(1), CH[c].n[1] + 12], 1.18, 0.86, 'a', 0.05, 0.3);
    TK(t, 1);
    TK(t + 0.6, 0.8, 1);
    TK(t + 0.9, 0.6);
    BS(t, CH[c].b - 12, 1.1, 1, 1);
  });
  ([[0, 1, 81], [1, 0.5, 84], [1.5, 1.5, 88], [3, 1, 86], [4, 0.5, 84], [4.5, 1.5, 88], [6, 2, 91], [8, 1, 88], [9, 3, 86]] as Note[]).forEach(([b, d, m]) =>
    ST(164.4 + b * 0.4, [m, m - 12], d * 0.39, 0.72, { a: 0.03, r: 0.2, br: 0.9 }),
  );
  put(whoosh(5.4, 700, 6500, 0.6, 0.9), 164.4, 1.0, 0, 0.3);
  put(glide(3.2, 3100, 3130, {}), 167.6, 0.022, 0, 0.7);
  onProgress(0.54);

  /* ════════ 53–58: KARANLIĞIN İÇİ ════════ */
  for (const [t, ns, d] of [
    [169.8, [53, 60, 64, 67], 5.2],
    [174.6, [52, 59, 62, 67], 4.8],
    [179.2, [53, 57, 60, 64], 3.4],
    [182.4, [55, 59, 62, 67], 3.4],
  ] as [number, number[], number][]) {
    ST(t, ns, d, 0.24, { a: 1.6, r: 1.6, br: 0.1 });
    CO(t, ns.slice(1, 3), d, 0.2, 'a', 1.8, 1.6);
  }
  ([[0, 69], [1.5, 72], [2, 76], [3, 74], [4, 74], [5.5, 71], [6, 67]] as [number, number][]).forEach(([b, m]) => M(171.2 + b * 1.02, m + 12, 0.42, b % 2 ? 0.2 : -0.2, 3));
  for (const [t, f] of [[170.4, 700], [172.2, 920], [175.9, 620], [179.0, 840], [184.6, 760]]) put(drip(f), t, 0.12, rnd() * 0.6, 0.8);
  A.slice(0, 8).forEach(([b, d, m]) => P(179.2 + b * BEAT, m, d * BEAT, 0.4, 0.05));
  arp8(179.2, CH.F, 0.2);
  arp8(182.4, CH.G, 0.2);

  /* ════════ 58–60.5: ATKI ════════ */
  A.slice(8).forEach(([b, d, m]) => P(185.6 + (b - 8) * BEAT, m, d * BEAT, 0.44, 0.05));
  arp8(185.6, CH.Em, 0.22);
  arp8(188.8, CH.Am, 0.26);
  arp8(192.0, CH.Am, 0.26, 0.4, 4);
  ST(185.6, CH.Em.n, 3.1, 0.24, { a: 1, r: 0.8, br: 0.12 });
  put(whoosh(1.2, 500, 1100, 0.7), 187.3, 0.14, 0.2, 0.3);
  [84, 88, 91, 96].forEach((m, i) => M(188.6 + i * 0.09, m, 0.4, 0.2, 2.8));
  ST(188.6, [45, 57, 60, 64, 69], 4.8, 0.5, { a: 0.7, r: 1.1, br: 0.28 });
  CO(188.8, [64, 69, 72], 4.4, 0.34, 'a', 1.2, 1);
  put(ney([[0, 2, 76], [2, 1, 72], [3, 1, 69], [4, 1, 72], [5, 1, 76]], BEAT), 188.8, 0.1, -0.15, 0.55);

  /* ════════ 60.5–65: SEN OLMASAN ════════ */
  const conf = ['Dm', 'G', 'C9', 'F', 'G'] as const;
  conf.forEach((c, i) => {
    const t = 193.6 + i * BAR;
    if (t > 207) return;
    const v = 0.46 + i * 0.07;
    const n = i === 4 ? 4 : 8;
    arp8(t, CH[c], v * 0.72, 0.4, n);
    ST(t, [CH[c].b, ...CH[c].n], n * 0.4, v, { a: 0.4, r: 0.7, br: 0.24 + i * 0.05 });
    if (i > 1) CO(t, CH[c].n.slice(1), n * 0.4, 0.2 + i * 0.09, 'a', 0.7, 0.8);
    BS(t, CH[c].b, n * 0.38, 0.5);
  });
  LEAD(193.6, B1, BEAT, 0.5, { a: 0.15, br: 0.42 });
  LEAD(193.6 + 8 * BEAT - 8 * BEAT, ([[8, 1, 72], [9, 1, 76], [10, 2, 79]] as Note[]), BEAT, 0.5, { a: 0.15, br: 0.45 });
  ST(203.2, [81, 69], 1.5, 0.42, { a: 0.2, r: 0.3, br: 0.45 });
  ST(204.8, [84, 72], 1.0, 0.46, { a: 0.15, r: 0.2, br: 0.5 });
  ST(205.8, [86, 74], 2.0, 0.55, { a: 0.3, r: 0.4, br: 0.6 });
  for (let i = 0; i < 5; i++) gliss(205.8 + i * 0.36, 0.9, 14, true, 0.26 + i * 0.03, 67 + i * 5);
  put(swell(2.2), 205.8, 0.3, 0, 0.4);
  onProgress(0.62);

  /* ════════ 65–72: FENER, VEDA, IŞIKLAR ════════ */
  for (let i = 0; i < 5; i++) put(tek(2), 208.5 + i * 0.22, 0.05, 0, 0.4);
  put(swell(1.2), 208.4, 0.3, 0, 0.3);
  put(boom(), 209.6, 1.1, 0, 0.5);
  put(crash(4.4), 209.6, 0.6, 0, 0.5);
  put(whoosh(1.6, 300, 4200, 0.7, 0.3), 209.6, 0.6, 0, 0.4);
  ST(209.6, [43, 55, 62, 67, 74], 1.55, 0.72, { a: 0.03, r: 0.2, br: 0.6 });
  [67, 69, 71, 72, 74, 76, 77, 79].forEach((m, i) => ST(209.6 + 0.8 + i * 0.1, [m, m + 12], 0.1, 0.5, { a: 0.01, r: 0.1, br: 0.7 }));
  for (let i = 0; i < 8; i++) TK(210.4 + i * 0.1, 0.4 + 0.06 * i, i % 2);
  const T0 = at(66);
  const big = ['F', 'G', 'Em', 'Am', 'Dm', 'G'] as const;
  big.forEach((c, i) => {
    const t = T0 + i * BAR;
    const soft = i === 2 || i === 3;
    const v = soft ? 0.52 : 1;
    ST(t, [CH[c].b, CH[c].b + 12, ...CH[c].n], BAR, 0.62 * v, { a: 0.12, r: 0.6, br: soft ? 0.3 : 0.6 });
    CO(t, [...CH[c].n.slice(1), CH[c].n[1] + 12], BAR, 0.6 * v, 'a', 0.2, 0.7);
    BS(t, CH[c].b - 12, BAR * 0.95, 0.8 * v, 0.2);
    arp8(t, CH[c], 0.46 * v);
    const p = [CH[c].n[0], CH[c].n[1], CH[c].n[2], CH[c].n[3], CH[c].n[1] + 12, CH[c].n[3], CH[c].n[2], CH[c].n[1]];
    for (let q = 0; q < 16; q++) M(t + q * 0.2, p[q % 8] + 12, 0.24 * (soft ? 0.7 : 1), q % 2 ? 0.55 : -0.55, 1.2);
    if (!soft) {
      TK(t, 0.9);
      TK(t + 1.2, 0.5, 1);
      TK(t + 1.6, 0.76);
      TK(t + 2.4, 0.5, 1);
      TK(t + 2.8, 0.6, 1);
      put(crash(3), t, 0.28, 0, 0.4);
      for (let q = 0; q < 8; q++) put(shaker(), t + q * 0.4, 0.07, 0.4, 0.1);
    }
  });
  LEAD(T0, A.slice(0, 8), BEAT, 0.86, { oct: 12, a: 0.06, br: 0.8 });
  LEAD(T0, A.slice(8), BEAT, 0.42, { a: 0.14, br: 0.4 });
  A.slice(8).forEach(([b, d, m]) => P(T0 + b * BEAT, m + 12, d * BEAT, 0.5, 0.1));
  LEAD(T0 + 4 * BAR, B1, BEAT, 0.78, { oct: 0, a: 0.06, br: 0.75 });
  B1.forEach(([b, d, m]) => K(T0 + 4 * BAR + b * BEAT, m + 12, 0.34, 0.3, d * 1.4));
  // Zerre göğe
  put(whoosh(2.4, 500, 3800, 1, 0.6), 220.6, 0.34, 0.4, 0.5);
  gliss(221.2, 1.6, 22, true, 0.3, 76);
  for (let i = 0; i < 40; i++) put(tek(2), 224.5 + 3 * (i / 40) + urnd() * 0.05, 0.03 + 0.03 * urnd(), -0.9 + 1.8 * (i / 40), 0.5);
  put(whoosh(2.3, 500, 3400, 1.2, 0.85), 226.2, 0.34, -0.2, 0.5);
  [91, 96, 100, 103].forEach((m, i) => M(228.5 + i * 0.1, m, 0.62, 0, 3));
  onProgress(0.7);

  /* ════════ 72–78: YILDIZLARIN EVİ ════════ */
  const end = ['C', 'Am', 'F', 'G', 'C9', 'C9'] as const;
  end.forEach((c, i) => {
    const t = at(72 + i);
    ST(t, CH[c].n, BAR, 0.34, { a: 0.9, r: 1.2, br: 0.16 });
    BS(t, CH[c].b, BAR * 0.9, 0.36);
    if (i < 4) arp8(t, CH[c], 0.32);
  });
  ([[0, 3, 79], [3, 1, 76], [4, 2, 76], [6, 1, 72], [7, 1, 69]] as Note[]).forEach(([b, d, m]) => P(at(72, b), m, d * BEAT, 0.5, 0.1));
  put(ney(A.slice(0, 8), BEAT), at(74), 0.12, -0.1, 0.5);
  A.slice(0, 8).forEach(([b, , m]) => M(at(74, b), m + 12, 0.34, 0.2, 2.4));
  CO(at(75), [62, 67, 71], BAR, 0.28, 'a', 1, 1);
  CO(at(76), [64, 67, 72], BAR * 1.6, 0.36, 'a', 0.6, 1.6);
  P(at(76), 36, 4, 0.6);
  P(at(76), 48, 4, 0.5);
  P(at(76), 72, 4, 0.5);
  M(at(76), 96, 0.5, 0, 3);
  M(244.9, 100, 0.6, 0.1, 2);
  M(245.02, 103, 0.6, 0.1, 2.4);
  gliss(246.2, 1.3, 16, true, 0.24, 72);
  ST(246.2, [48, 55, 60, 64, 67, 74], 3.2, 0.4, { a: 0.4, r: 1.4, br: 0.35 });
  [84, 91, 96].forEach((m, i) => M(246.4 + i * 0.35, m, 0.5, i % 2 ? 0.3 : -0.3, 3));

  /* ════════ 78–81: JENERİK ════════ */
  (['F', 'G'] as const).forEach((c, i) => {
    arp8(at(78 + i), CH[c], 0.34);
    ST(at(78 + i), CH[c].n, BAR, 0.32, { a: 0.6, r: 0.9, br: 0.2 });
    BS(at(78 + i), CH[c].b, BAR, 0.36);
  });
  A.slice(0, 8).forEach(([b, , m]) => {
    K(at(78, b), m, 0.5, 0.15, 2);
    M(at(78, b), m + 12, 0.28, -0.2, 2);
  });
  ST(at(80), [36, 48, 55, 60, 64, 71], 1.9, 0.4, { a: 0.3, r: 1.4, br: 0.22 });
  [60, 64, 67, 71, 74, 79, 84].forEach((m, i) => {
    P(at(80) + i * 0.13, m, 2.4, 0.42, -0.3 + i * 0.1);
    M(at(80) + i * 0.13, m + 12, 0.24, 0.3 - i * 0.1, 2.6);
  });
  put(purr(1.0), 257.4, 0.24, -0.2, 0.1);
  put(meow(0.42, 440, 1.3), 257.5, 0.07, -0.2, 0.2);

  /* ════════ KARAKTER SESLERİ ════════ */
  const VC: Partial<Record<Who, Voice & { g: number }>> = {
    anlatici: { f0: 232, size: 1.13, breath: 0.07, range: 0.8, g: 0.2 },
    ela: { f0: 278, size: 1.18, breath: 0.05, range: 1.2, g: 0.21 },
    zerre: { f0: 432, size: 1.38, breath: 0.03, range: 1.6, g: 0.16 },
    minik: { f0: 322, size: 1.3, breath: 0.12, range: 0.8, g: 0.18 },
  };
  const VS = new Float32Array(N);
  for (const c of CUES) {
    const d = sayLen(c);
    if (c.who === 'karalti') {
      const a = speak(c.text, d, { f0: 71, size: 0.84, breath: 0.2, growl: 1, range: 0.6 });
      const b = speak(c.text, d, { f0: 53, size: 0.72, breath: 0.3, growl: 1, range: 0.4 });
      put(a, c.a, 0.85, -0.25, 0.6);
      put(b, c.a + 0.05, 0.95, 0.25, 0.7);
      continue;
    }
    const v = VC[c.who];
    if (!v) continue;
    const x = speak(c.text, d, v);
    const i0 = Math.round(c.a * SR);
    const wet = c.who === 'anlatici' ? 0.34 : c.who === 'minik' ? 0.42 : 0.14;
    for (let i = 0; i < x.length && i0 + i < N; i++) {
      V[i0 + i] += x[i] * v.g;
      VS[i0 + i] += x[i] * v.g * wet;
    }
  }
  reverb(VS, V, V, 0.5, 1.9);
  filt(V, biq('hp', 130, 0.7));
  filt(V, biq('lp', 5200, 0.6));
  onProgress(0.78);
  clearCache();

  /* ════════ ORTAM: deniz, rüzgâr, yağmur ════════ */
  const curve = (k: [number, number][]) => {
    let j = 0;
    return (t: number) => {
      while (j < k.length - 2 && t >= k[j + 1][0]) j++;
      const [a, va] = k[j];
      const [b, vb] = k[j + 1];
      return va + (vb - va) * Math.max(0, Math.min(1, (t - a) / (b - a || 1)));
    };
  };
  const seaG = curve([[0, 0], [17.5, 0], [20, 0.55], [38, 0.42], [44.8, 0.2], [52, 0.24], [63, 0.2], [66, 0.07], [89, 0.12], [97, 0.3], [102, 0], [127, 0], [129, 0.5], [135, 0.7], [147, 0.45], [163, 0.35], [168, 0], [208, 0], [210, 0.45], [217, 0.36], [226, 0.42], [243, 0.34], [250, 0.12], [259, 0]]);
  const winG = curve([[0, 0], [2, 0.32], [12, 0.34], [19, 0.08], [44, 0.12], [47, 0.42], [57, 0.42], [63, 0.24], [68, 0.08], [89, 0.2], [96, 0.6], [102, 0.5], [121, 0.6], [127, 0.5], [130, 0.24], [134, 0.6], [147, 0.7], [153, 0.55], [159, 0.4], [164, 0.9], [169, 0.1], [172, 0.04], [206, 0.04], [210, 0.24], [230, 0.16], [259, 0.05]]);
  const rainG = curve([[0, 0], [134, 0], [134.8, 0.55], [147, 0.42], [153.6, 0.62], [159, 0.36], [163, 0.3], [167, 0], [260, 0]]);
  let s1 = 0;
  let s2 = 0;
  let w1 = 0;
  let w2 = 0;
  let w3 = 0;
  let w4 = 0;
  let r1 = 0;
  let r2 = 0;
  let gs = 0;
  let gw = 0;
  let gr = 0;
  let swl = 0;
  let cf = 0.03;
  for (let i = 0; i < N; i++) {
    if ((i & 255) === 0) {
      const t = i / SR;
      gs = seaG(t);
      gw = winG(t);
      gr = rainG(t);
      swl = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.78 + Math.sin(t * 0.21) * 2)) ** 1.6;
      cf = 0.018 + 0.03 * (0.5 + 0.5 * Math.sin(t * 0.63 + 2 * Math.sin(t * 0.17)));
    }
    const a = rnd();
    const b = rnd();
    s1 += 0.11 * (a - s1);
    s2 += 0.11 * (b - s2);
    // iki kutuplu dar bant: rüzgâr uğultusu
    w1 += cf * (a - w1 - w2 * 0.35);
    w2 += cf * w1;
    w3 += cf * (b - w3 - w4 * 0.35);
    w4 += cf * w3;
    r1 += 0.5 * (a - r1);
    r2 += 0.5 * (b - r2);
    const q = gs * swl * 0.19;
    const w = gw * 0.62;
    L[i] += s1 * q + w1 * w + (a - r1) * gr * 0.05;
    R[i] += s2 * q + w3 * w + (b - r2) * gr * 0.05;
    S[i] += (w1 + w3) * w * 0.08;
  }
  onProgress(0.84);
  reverb(S, L, R, 0.62, 2.9, (p) => onProgress(0.84 + p * 0.1));

  /* ════════ SON KARIŞIM: yumuşak sıkıştırma + tepe sınırı ════════ */
  let env = 0;
  let dcL = 0;
  let dcR = 0;
  let gain = 1;
  let peak = 0;
  for (let i = 0; i < N; i++) {
    dcL += 0.0012 * (L[i] - dcL);
    dcR += 0.0012 * (R[i] - dcR);
    const l = L[i] - dcL;
    const r = R[i] - dcR;
    const e = l * l + r * r;
    env += (e - env) * (e > env ? 0.003 : 0.00009);
    if ((i & 15) === 0) {
      const rms = Math.sqrt(env * 0.5);
      gain = rms > 0.13 ? (0.13 / rms) ** 0.46 : 1;
    }
    L[i] = Math.tanh(l * gain * 1.55);
    R[i] = Math.tanh(r * gain * 1.55);
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const g = 0.94 / Math.max(peak, 0.2);
  const fi = 0.02 * SR;
  const fo = 1.6 * SR;
  for (let i = 0; i < N; i++) {
    const f = Math.min(1, i / fi, (N - i) / fo);
    L[i] *= g * f;
    R[i] *= g * f;
  }
  onProgress(0.97);
  return { L, R, V };
}
