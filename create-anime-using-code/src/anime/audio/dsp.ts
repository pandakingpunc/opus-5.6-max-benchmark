/**
 * Ses sentezi yapı taşları. Hiç örnek (sample) yok: her ses matematikle üretilir.
 * Çalgılar tek kanallı Float32Array döndürür; karıştırıcı bunları zamana yerleştirir.
 */
export const SR = 32000;
const TAU = Math.PI * 2;
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

let rs = 0x2f6e2b1;
export const rnd = () => {
  rs ^= rs << 13;
  rs ^= rs >>> 17;
  rs ^= rs << 5;
  return (rs >>> 0) / 2147483648 - 1;
};
export const urnd = () => rnd() * 0.5 + 0.5;

const cache = new Map<string, Float32Array>();
const memo = (k: string, f: () => Float32Array) => {
  let b = cache.get(k);
  if (!b) {
    b = f();
    cache.set(k, b);
  }
  return b;
};
export const clearCache = () => cache.clear();
const buf = (s: number) => new Float32Array(Math.max(1, Math.floor(s * SR)));

/* ───────────── süzgeçler ───────────── */
export interface Biq {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}
export function biq(type: 'lp' | 'hp' | 'bp', f: number, q: number): Biq {
  const w = (TAU * Math.min(f, SR * 0.47)) / SR;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  if (type === 'lp') return { b0: (1 - c) / 2 / a0, b1: (1 - c) / a0, b2: (1 - c) / 2 / a0, a1: (-2 * c) / a0, a2: (1 - al) / a0 };
  if (type === 'hp') return { b0: (1 + c) / 2 / a0, b1: -(1 + c) / a0, b2: (1 + c) / 2 / a0, a1: (-2 * c) / a0, a2: (1 - al) / a0 };
  return { b0: al / a0, b1: 0, b2: -al / a0, a1: (-2 * c) / a0, a2: (1 - al) / a0 };
}
export function filt(x: Float32Array, c: Biq) {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = c.b0 * v + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}
const blep = (t: number, dt: number) => {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
};
/** ADSR benzeri yumuşak zarf */
function shape(x: Float32Array, a: number, dur: number, r: number, k = 1) {
  const na = a * SR;
  const nd = dur * SR;
  const nr = r * SR;
  for (let i = 0; i < x.length; i++) {
    let e = i < na ? 0.5 - 0.5 * Math.cos((Math.PI * i) / na) : 1;
    if (i > nd) {
      const q = Math.min(1, (i - nd) / nr);
      e *= (1 - q) ** 2;
    }
    x[i] *= e * k;
  }
  return x;
}
/** Üstel sönen kısmi sesler: [oran, genlik, sönme sn] */
function partials(f: number, len: number, ps: [number, number, number][]) {
  const o = buf(len);
  for (const [r, a, d] of ps) {
    const fr = f * r;
    if (fr > SR * 0.46) continue;
    const w = (TAU * fr) / SR;
    const c = Math.cos(w);
    const s = Math.sin(w);
    let x = 0;
    let y = a;
    const dec = Math.exp(-6.9 / (d * SR));
    const n = Math.min(o.length, Math.floor(d * SR * 1.25));
    for (let i = 0; i < n; i++) {
      o[i] += x;
      const nx = (x * c + y * s) * dec;
      y = (y * c - x * s) * dec;
      x = nx;
    }
  }
  return o;
}

/* ───────────── çalgılar ───────────── */
export const piano = (m: number, dur: number) =>
  memo(`p${m}-${dur.toFixed(2)}`, () => {
    const f = mtof(m);
    const len = Math.min(dur + 0.9, 5);
    const B = 0.00035 * 2 ** ((m - 60) / 12);
    const base = 3.6 * 2 ** ((60 - m) / 22);
    const ps: [number, number, number][] = [];
    for (let k = 1; k <= 9; k++) {
      const a = (k === 1 ? 1 : 0.72) * k ** -1.15 * Math.exp(-0.1 * k) * (0.35 + Math.abs(Math.sin(Math.PI * k * 0.137)));
      const r = k * Math.sqrt(1 + B * k * k);
      ps.push([r, a * 0.62, base / (1 + 0.5 * (k - 1))]);
      ps.push([r * 1.0007, a * 0.38, (base / (1 + 0.5 * (k - 1))) * 0.34]);
    }
    const o = partials(f, len, ps);
    // çekiç
    let lp = 0;
    for (let i = 0; i < 0.02 * SR && i < o.length; i++) {
      lp += 0.3 * (rnd() - lp);
      o[i] += lp * 0.35 * (1 - i / (0.02 * SR));
    }
    for (let i = 0; i < 0.004 * SR; i++) o[i] *= i / (0.004 * SR);
    const nd = dur * SR;
    for (let i = Math.floor(nd); i < o.length; i++) o[i] *= Math.exp((-(i - nd) / SR) * 9);
    return o;
  });
/** Müzik kutusu / çelesta */
export const mbox = (m: number, len = 2.2) =>
  memo(`m${m}-${len}`, () => {
    const o = partials(mtof(m), len, [
      [1, 0.8, len],
      [2.003, 0.2, len * 0.55],
      [3.01, 0.13, len * 0.32],
      [5.42, 0.12, 0.28],
      [8.9, 0.06, 0.1],
      [13.2, 0.03, 0.05],
    ]);
    for (let i = 0; i < 40; i++) o[i] += rnd() * 0.1 * (1 - i / 40);
    return o;
  });
/** Yaylı topluluğu: hafif akortsuz dört testere + vibrato */
export const strings = (m: number, dur: number, o: { a?: number; r?: number; br?: number; seed?: number; vib?: number } = {}) => {
  const a = o.a ?? 0.5;
  const r = o.r ?? 0.7;
  const br = o.br ?? 0.4;
  const seed = o.seed ?? 0;
  return memo(`s${m}-${dur.toFixed(2)}-${a}-${r}-${br}-${seed}`, () => {
    const x = buf(dur + r);
    const f = mtof(m);
    const det = seed ? [-8.5, -3, 2, 6.5] : [-6, -1.5, 3.5, 9];
    det.forEach((c, v) => {
      let ph = (v * 0.37 + seed * 0.21 + m * 0.13) % 1;
      let inc = 0;
      const rate = 4.8 + v * 0.35 + seed * 0.2;
      for (let i = 0; i < x.length; i++) {
        if ((i & 63) === 0) {
          const t = i / SR;
          const vb = (o.vib ?? 1) * 7 * Math.sin(TAU * rate * t + v * 1.7) * Math.min(1, t / 0.7);
          inc = (f * 2 ** ((c + vb) / 1200)) / SR;
        }
        x[i] += (2 * ph - 1 - blep(ph, inc)) * 0.25;
        ph += inc;
        if (ph >= 1) ph -= 1;
      }
    });
    filt(x, biq('lp', Math.min(9000, f * 1.6 + 500 + br * 4200), 0.62));
    filt(x, biq('lp', Math.min(11000, f * 3 + 1500 + br * 5000), 0.7));
    filt(x, biq('hp', Math.max(50, f * 0.6), 0.7));
    return shape(x, a, dur, r);
  });
};
/** Kısa yay (staccato) */
export const stac = (m: number, br = 0.6) => strings(m, 0.09, { a: 0.012, r: 0.2, br, vib: 0 });
const FORM = {
  a: [760, 1180, 2800],
  o: [420, 820, 2500],
};
/** Koro: formant süzgeçli testereler */
export const choir = (m: number, dur: number, v: 'a' | 'o' = 'a', a = 0.8, r = 1.1) =>
  memo(`c${m}-${dur.toFixed(2)}-${v}-${a}-${r}`, () => {
    const src = new Float32Array(strings(m, dur + r - 0.02, { a: 0.02, r: 0.02, br: 0.9, seed: m % 2, vib: 1.7 }));
    const out = new Float32Array(src.length);
    FORM[v].forEach((f, i) => {
      const x = filt(new Float32Array(src), biq('bp', f, 5 + i * 2));
      const g = [1.7, 1.1, 0.5][i];
      for (let j = 0; j < out.length; j++) out[j] += x[j] * g;
    });
    let lp = 0;
    for (let j = 0; j < out.length; j++) {
      lp += 0.25 * (rnd() - lp);
      out[j] += src[j] * 0.1 + lp * 0.025;
    }
    return shape(out, a, dur, r);
  });
/** Kanun: Karplus–Strong, çift tel */
export const kanun = (m: number, len = 1.7, bright = 0.62) =>
  memo(`k${m}-${len}-${bright}`, () => {
    const o = buf(len);
    for (const c of [0, 4]) {
      const f = mtof(m) * 2 ** (c / 1200);
      const p = SR / f - 0.44;
      const n = Math.floor(p);
      const fr = p - n;
      const d = new Float32Array(n + 1);
      let lp = 0;
      for (let i = 0; i <= n; i++) {
        lp += bright * (rnd() - lp);
        d[i] = lp;
      }
      // mızrap yeri
      const pk = Math.max(1, Math.floor(n * 0.14));
      const e = new Float32Array(d);
      for (let i = 0; i <= n; i++) d[i] = e[i] - 0.8 * e[(i + pk) % (n + 1)];
      const g = 0.9972 - 0.0014 * (m > 72 ? 1 : 0);
      let idx = 0;
      let prev = 0;
      for (let i = 0; i < o.length; i++) {
        const a = d[idx];
        const b = d[(idx + 1) % (n + 1)];
        const y = a + (b - a) * (1 - fr);
        const z = g * (0.56 * y + 0.44 * prev);
        prev = y;
        d[idx] = z;
        o[i] += y * 0.55;
        idx = (idx + 1) % (n + 1);
      }
    }
    const nr = 0.1 * SR;
    for (let i = 0; i < nr; i++) o[o.length - 1 - i] *= i / nr;
    return filt(o, biq('hp', 90, 0.7));
  });
/** Ney: nefesli sinüs, kaydırmalı geçiş */
export function ney(notes: [number, number, number][], beat: number) {
  const end = notes[notes.length - 1];
  const o = buf((end[0] + end[1]) * beat + 0.8);
  let ph = 0;
  let f = mtof(notes[0][2]);
  let amp = 0;
  let k = 0;
  let n1 = 0;
  let n2 = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    while (k < notes.length - 1 && t >= notes[k + 1][0] * beat) k++;
    const nt = notes[k];
    const u = t - nt[0] * beat;
    const d = nt[1] * beat;
    const target = mtof(nt[2]);
    f += (target - f) * 0.0009;
    const on = u < d * 0.94 ? 1 : 0;
    amp += (on * (0.72 + 0.28 * Math.sin(Math.min(1, u / d) * Math.PI)) - amp) * (on ? 0.0007 : 0.0005);
    const vib = Math.sin(TAU * 5.1 * t) * 0.006 * Math.min(1, Math.max(0, u - 0.25) * 2.5);
    ph += (f * (1 + vib)) / SR;
    if (ph > 1) ph -= 1;
    const w = TAU * ph;
    const w0 = rnd();
    n1 += 0.22 * (w0 - n1);
    n2 += 0.03 * (w0 - n2);
    const br = n1 - n2;
    o[i] = amp * (Math.sin(w) + 0.3 * amp * Math.sin(2 * w + 0.4) + 0.2 * amp * Math.sin(3 * w) + 0.05 * Math.sin(4 * w) + br * (0.24 + 0.12 * Math.sin(w)));
  }
  return o;
}
export const bass = (m: number, dur: number, drive = 0) =>
  memo(`b${m}-${dur.toFixed(2)}-${drive}`, () => {
    const o = buf(dur + 0.12);
    const f = mtof(m);
    let ph = 0;
    for (let i = 0; i < o.length; i++) {
      ph += f / SR;
      if (ph > 1) ph -= 1;
      const s = Math.sin(TAU * ph) + 0.32 * Math.sin(2 * TAU * ph) + (0.1 + drive * 0.3) * Math.sin(3 * TAU * ph) + drive * 0.2 * (2 * ph - 1 - blep(ph, f / SR));
      o[i] = Math.tanh(s * (1 + drive * 1.6)) * Math.exp((-i / SR) * (drive ? 2.4 : 0.7));
    }
    return shape(o, 0.008, dur, 0.12, 0.8);
  });

/* ───────────── vurmalılar ───────────── */
function drum(len: number, f0: number, f1: number, drop: number, dec: number, nz: number, nf: number, nd: number) {
  const o = buf(len);
  let ph = 0;
  let lp = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    ph += (f1 + (f0 - f1) * Math.exp(-t / drop)) / SR;
    lp += nf * (rnd() - lp);
    o[i] = Math.sin(TAU * ph) * Math.exp(-t / dec) + lp * nz * Math.exp(-t / nd);
  }
  for (let i = 0; i < 24; i++) o[i] *= i / 24;
  return o;
}
export const taiko = (k = 0) => memo(`tk${k}`, () => drum(1.3, 150 - k * 12, 54 - k * 4, 0.045, 0.3, 0.75, 0.16, 0.035));
export const dum = () => memo('dum', () => drum(0.6, 190, 88, 0.03, 0.15, 0.4, 0.3, 0.014));
export const tek = (k = 0) =>
  memo(`tek${k}`, () => {
    const o = partials(420 + k * 70, 0.3, [
      [1, 0.4, 0.12],
      [2.31, 0.42, 0.1],
      [3.77, 0.3, 0.07],
    ]);
    for (let i = 0; i < 0.05 * SR; i++) o[i] += rnd() * 0.6 * Math.exp(-i / (0.006 * SR));
    return filt(o, biq('hp', 320, 0.7));
  });
export const shaker = () =>
  memo('shk', () => {
    const o = buf(0.09);
    for (let i = 0; i < o.length; i++) o[i] = rnd() * Math.min(1, i / 200) * Math.exp(-i / (0.018 * SR));
    return filt(o, biq('hp', 6200, 0.8));
  });
export const crash = (len = 3.4) =>
  memo(`cr${len}`, () => {
    const o = buf(len);
    for (let i = 0; i < o.length; i++) o[i] = rnd() * Math.exp((-i / SR) * (3.4 / len) * 1.5) * Math.min(1, i / 60);
    const a = filt(new Float32Array(o), biq('bp', 5200, 0.6));
    const b = filt(o, biq('hp', 7600, 0.7));
    for (let i = 0; i < b.length; i++) b[i] = b[i] * 0.7 + a[i];
    return b;
  });
/** Ters zil: kabararak gelen gerilim */
export const swell = (len: number) =>
  memo(`sw${len.toFixed(2)}`, () => {
    const o = buf(len);
    for (let i = 0; i < o.length; i++) o[i] = rnd() * (i / o.length) ** 2.6;
    filt(o, biq('hp', 3200, 0.7));
    for (let i = 0; i < 300; i++) o[o.length - 1 - i] *= i / 300;
    return o;
  });
export const boom = () => memo('boom', () => drum(3.2, 120, 30, 0.12, 0.95, 1.1, 0.05, 0.42));

/* ───────────── efektler ───────────── */
/** Bant geçiren gürültü süpürmesi */
export function whoosh(len: number, f0: number, f1: number, q = 1.6, peak = 0.5) {
  const o = buf(len);
  let y1 = 0;
  let y2 = 0;
  let x1 = 0;
  let x2 = 0;
  let c = biq('bp', f0, q);
  for (let i = 0; i < o.length; i++) {
    const u = i / o.length;
    if ((i & 31) === 0) c = biq('bp', f0 * (f1 / f0) ** u, q);
    const v = rnd();
    const y = c.b0 * v + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    const e = u < peak ? (u / peak) ** 2 : ((1 - u) / (1 - peak)) ** 1.6;
    o[i] = y * e * 2.2;
  }
  return o;
}
/** Kayan sinüs + harmonikler */
export function glide(len: number, f0: number, f1: number, o2: { curve?: number; h2?: number; trem?: number; air?: number } = {}) {
  const o = buf(len);
  let ph = 0;
  let lp = 0;
  for (let i = 0; i < o.length; i++) {
    const u = i / o.length;
    const f = f0 * (f1 / f0) ** (u ** (o2.curve ?? 1));
    ph += f / SR;
    lp += 0.2 * (rnd() - lp);
    const tr = o2.trem ? 1 - 0.4 * (0.5 + 0.5 * Math.sin((TAU * o2.trem * i) / SR)) : 1;
    o[i] = (Math.sin(TAU * ph) + (o2.h2 ?? 0.2) * Math.sin(2 * TAU * ph) + lp * (o2.air ?? 0)) * tr * Math.min(1, u * 14) * Math.min(1, (1 - u) * 7);
  }
  return o;
}
export function thunder(len = 4.2) {
  const o = buf(len);
  let lp = 0;
  let l2 = 0;
  let g = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    if ((i & 1023) === 0) g = 0.45 + 0.55 * urnd();
    const w = rnd();
    lp += 0.035 * (w - lp);
    l2 += 0.3 * (w - l2);
    o[i] = lp * 5.2 * g * Math.exp(-t / 1.5) * Math.min(1, t * 9) + l2 * 0.9 * Math.exp(-t / 0.055);
  }
  return filt(o, biq('lp', 2600, 0.7));
}
/** Cam/ışık parçalanması */
export function shatter(n = 46, len = 1.8, lo = 1500, hi = 7600) {
  const o = buf(len);
  for (let k = 0; k < n; k++) {
    const f = lo * (hi / lo) ** urnd();
    const t0 = Math.floor(urnd() ** 2 * len * 0.55 * SR);
    const p = partials(f, 0.5, [
      [1, 0.24, 0.12 + 0.3 * urnd()],
      [1.71, 0.12, 0.09],
    ]);
    for (let i = 0; i < p.length && t0 + i < o.length; i++) o[t0 + i] += p[i];
  }
  for (let i = 0; i < 0.16 * SR; i++) o[i] += rnd() * 0.42 * Math.exp(-i / (0.03 * SR));
  return o;
}
/** Metalik kalkan çınlaması */
export const clang = (k = 0) =>
  memo(`cl${k}`, () => {
    const f = 392 * 2 ** (k / 12);
    return partials(f, 2.4, [
      [1, 0.5, 2.0],
      [1.48, 0.36, 1.6],
      [2.09, 0.3, 1.2],
      [2.56, 0.24, 0.9],
      [3.9, 0.2, 0.6],
      [5.2, 0.15, 0.3],
    ]);
  });
export function gullCry(k = 0) {
  const calls = k % 2 ? [0, 0.24, 0.46, 0.66] : [0, 0.42];
  const o = buf(1.5);
  calls.forEach((c, j) => {
    const L = k % 2 ? 0.17 : 0.36;
    let ph = 0;
    for (let i = 0; i < L * SR; i++) {
      const u = i / (L * SR);
      const f = (1050 + k * 60) * (1 + 0.42 * Math.sin(Math.PI * u ** 0.6)) * (1 - 0.03 * j);
      ph += f / SR;
      const s = Math.sin(TAU * ph + 1.3 * Math.sin(TAU * ph * 0.5)) + 0.4 * Math.sin(2 * TAU * ph);
      o[Math.floor(c * SR) + i] += s * Math.sin(Math.PI * u) ** 0.7 * 0.5;
    }
  });
  return filt(o, biq('bp', 1900, 0.8));
}
export function horn(len = 2.6) {
  const o = buf(len);
  for (const f of [146.8, 185, 147.6]) {
    let ph = 0;
    for (let i = 0; i < o.length; i++) {
      ph += f / SR;
      if (ph > 1) ph -= 1;
      o[i] += (2 * ph - 1 - blep(ph, f / SR)) * 0.3;
    }
  }
  filt(o, biq('lp', 620, 0.9));
  return shape(o, 0.18, len - 0.7, 0.7);
}
export function heart() {
  return memo('hrt', () => {
    const o = buf(0.75);
    for (const [t0, a, f] of [
      [0, 1, 62],
      [0.22, 0.7, 54],
    ]) {
      let ph = 0;
      for (let i = 0; i < 0.3 * SR; i++) {
        const t = i / SR;
        ph += (f + 46 * Math.exp(-t / 0.018)) / SR;
        o[Math.floor(t0 * SR) + i] += Math.sin(TAU * ph) * a * Math.exp(-t / 0.075) * Math.min(1, i / 40);
      }
    }
    return o;
  });
}
export const drip = (f: number) => {
  const o = buf(0.5);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    ph += (f * (1 + 1.1 * Math.min(1, t / 0.05))) / SR;
    o[i] = Math.sin(TAU * ph) * Math.exp(-t / 0.06) * Math.min(1, i / 30);
  }
  return o;
};
export const step = (k: number) =>
  memo(`st${k}`, () => {
    const o = drum(0.12, 210 + k * 30, 110, 0.012, 0.02, 0.9, 0.5, 0.008);
    return filt(o, biq('hp', 140, 0.7));
  });

/* ───────────── ses yolu: formant konuşma ───────────── */
/** Türkçe ünlülerin yaklaşık formantları */
const VOW: Record<string, [number, number, number]> = {
  a: [720, 1220, 2550],
  e: [520, 1780, 2500],
  ı: [380, 1380, 2350],
  i: [300, 2200, 2900],
  o: [490, 880, 2420],
  ö: [440, 1480, 2260],
  u: [330, 780, 2280],
  ü: [310, 1720, 2200],
};
const SEMI: Record<string, [number, number, number, number]> = {
  m: [260, 1000, 2200, 0.42],
  n: [280, 1500, 2400, 0.42],
  l: [360, 1200, 2600, 0.55],
  r: [430, 1300, 1900, 0.5],
  y: [300, 2100, 2800, 0.55],
  v: [320, 1000, 2300, 0.35],
  ğ: [440, 1200, 2300, 0.6],
  z: [300, 1600, 2500, 0.3],
  j: [300, 1700, 2500, 0.3],
  b: [240, 900, 2200, 0.24],
  d: [260, 1600, 2500, 0.24],
  g: [260, 1400, 2300, 0.24],
  c: [260, 1800, 2500, 0.24],
};
const FRIC: Record<string, [number, number]> = { s: [6200, 0.2], ş: [3400, 0.26], z: [6000, 0.1], h: [1600, 0.12], f: [4200, 0.1], ç: [3600, 0.26], t: [4600, 0.2], k: [2200, 0.2], p: [1200, 0.16], c: [3300, 0.14], j: [3300, 0.14] };

export interface Voice {
  f0: number;
  /** ses yolu ölçeği: küçük gövde → büyük değer */
  size: number;
  breath: number;
  growl?: number;
  range?: number;
}
export function speak(text: string, dur: number, v: Voice) {
  const s = text.toLocaleLowerCase('tr');
  const n = s.length;
  const o = buf(dur + 0.2);
  const q = /\?\s*$/.test(s);
  const ex = /!\s*$/.test(s);
  const F = [500, 1400, 2500];
  const st = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  let co = F.map((f, i) => biq('bp', f * v.size, 5 + i * 2));
  let amp = 0;
  let ph = 0;
  let fr = 0;
  let nz = 0;
  let nl = 0;
  let nh = 0;
  let gl = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const u = t / dur;
    const k = Math.floor(u * n);
    const ch = k < n ? s[k] : ' ';
    const vw = VOW[ch];
    const sm = SEMI[ch];
    const fc = FRIC[ch];
    const w = u * n - k;
    const tgt = vw ?? sm;
    if ((i & 31) === 0) {
      if (tgt) for (let j = 0; j < 3; j++) F[j] += (tgt[j] - F[j]) * 0.085;
      co = F.map((f, j) => biq('bp', f * v.size, 5 + j * 2));
    }
    const ta = vw ? 1 : sm ? sm[3] : 0;
    amp += (ta - amp) * 0.0032;
    // ezgi: cümle başında yüksek, sonda düşer; soruda yükselir
    const vowelBeat = Math.sin(u * n * 0.9) * 0.05;
    const arc = q ? 0.96 + 0.34 * Math.max(0, u - 0.55) * 2 : ex ? 1.12 - 0.16 * u : 1.06 - 0.17 * u;
    const f0 = v.f0 * (arc + vowelBeat * (v.range ?? 1)) * (1 + 0.012 * Math.sin(TAU * 5.4 * t));
    ph += f0 / SR;
    if (ph > 1) ph -= 1;
    // yumuşak gırtlak darbesi
    const saw = 2 * ph - 1 - blep(ph, f0 / SR);
    gl += 0.24 * (saw - gl);
    const g = v.growl ? gl * (1 + v.growl * Math.sin(TAU * 27 * t) * 0.6) + v.growl * 0.4 * Math.sin(TAU * ph * 0.5) : gl;
    const src = (g + rnd() * v.breath) * amp;
    let y = 0;
    for (let j = 0; j < 3; j++) {
      const c = co[j];
      const z = st[j];
      const r = c.b0 * src + c.b2 * z[1] - c.a1 * z[2] - c.a2 * z[3];
      z[1] = z[0];
      z[0] = src;
      z[3] = z[2];
      z[2] = r;
      y += r * [2.6, 1.7, 0.8][j];
    }
    // sürtünmeli ünsüzler
    const tf = fc ? fc[1] * (/[tkpç]/.test(ch) ? (w > 0.45 && w < 0.8 ? 1.2 : 0) : Math.sin(Math.PI * w)) : 0;
    fr += (tf - fr) * 0.01;
    if (fr > 0.0005) {
      const x = rnd();
      const cut = fc ? Math.min(0.92, (fc[0] / SR) * 5) : 0.6;
      nl += cut * (x - nl);
      nh += 0.18 * (nl - nh);
      nz = nl - nh;
    }
    o[i] = y + nz * fr * 1.1 + gl * amp * 0.1;
  }
  const e = 0.03 * SR;
  for (let i = 0; i < e; i++) {
    o[i] *= i / e;
    o[o.length - 1 - i] *= i / e;
  }
  return o;
}
/** Kedi: formant süpürmeli miyav */
export function meow(len: number, f0: number, peak: number, wob = 0, rough = 0) {
  const o = buf(len);
  let ph = 0;
  let gl = 0;
  const z = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  let c = [biq('bp', 500, 4), biq('bp', 1400, 5)];
  for (let i = 0; i < o.length; i++) {
    const u = i / o.length;
    const f = f0 * (1 + (peak - 1) * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.8) * (1 + wob * Math.sin(TAU * 9 * (i / SR)));
    ph += f / SR;
    if (ph > 1) ph -= 1;
    gl += 0.4 * (2 * ph - 1 - blep(ph, f / SR) - gl);
    if ((i & 31) === 0) {
      const op = Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.7;
      c = [biq('bp', 380 + 760 * op, 4), biq('bp', 2300 - 700 * u, 5)];
    }
    const src = gl + rnd() * (0.05 + rough);
    let y = 0;
    for (let j = 0; j < 2; j++) {
      const s = z[j];
      const r = c[j].b0 * src + c[j].b2 * s[1] - c[j].a1 * s[2] - c[j].a2 * s[3];
      s[1] = s[0];
      s[0] = src;
      s[3] = s[2];
      s[2] = r;
      y += r * [2.4, 1.6][j];
    }
    o[i] = y * Math.min(1, u * 9) * Math.min(1, (1 - u) * 4);
  }
  return o;
}
export function purr(len: number) {
  const o = buf(len);
  let lp = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR;
    const u = i / o.length;
    const m = Math.max(0, Math.sin(TAU * 24 * t)) ** 2;
    lp += 0.12 * (rnd() - lp);
    o[i] = (lp * 2.2 + 0.5 * Math.sin(TAU * 118 * t * (1 + 0.25 * u))) * m * Math.sin(Math.PI * u) ** 0.5;
  }
  return o;
}

/* ───────────── yankı ───────────── */
/** 8 hatlı geri beslemeli gecikme ağı; mono girer, stereo çıkar */
export function reverb(send: Float32Array, L: Float32Array, R: Float32Array, wet: number, t60 = 2.9, tick?: (p: number) => void) {
  const dl = [1031, 1327, 1523, 1871, 2053, 2311, 2593, 2861];
  const lines = dl.map((d) => new Float32Array(d));
  const g = dl.map((d) => 10 ** ((-3 * d) / (t60 * SR)));
  const pos = new Int32Array(8);
  const lp = new Float64Array(8);
  const v = new Float64Array(8);
  const pre = new Float32Array(640);
  let pp = 0;
  let hp = 0;
  const n = send.length;
  for (let i = 0; i < n; i++) {
    if ((i & 0xfffff) === 0) tick?.(i / n);
    const x0 = pre[pp];
    pre[pp] = send[i];
    pp = (pp + 1) % 640;
    hp += 0.02 * (x0 - hp);
    const x = (x0 - hp) * 0.35;
    for (let k = 0; k < 8; k++) {
      const y = lines[k][pos[k]];
      lp[k] += 0.62 * (y - lp[k]);
      v[k] = lp[k] * g[k];
    }
    L[i] += (v[0] + v[2] - v[4] + v[6]) * wet;
    R[i] += (v[1] - v[3] + v[5] + v[7]) * wet;
    // Hadamard karışımı
    for (let h = 1; h < 8; h <<= 1)
      for (let a = 0; a < 8; a += h << 1)
        for (let b = a; b < a + h; b++) {
          const p = v[b];
          const q = v[b + h];
          v[b] = p + q;
          v[b + h] = p - q;
        }
    for (let k = 0; k < 8; k++) {
      lines[k][pos[k]] = v[k] * 0.35355339 + x;
      pos[k]++;
      if (pos[k] === dl[k]) pos[k] = 0;
    }
  }
}
