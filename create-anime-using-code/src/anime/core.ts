/**
 * Çizim çekirdeği: matematik, renk, mürekkep çizgisi, cel-shading ve katman önbelleği.
 * Bütün film 1920×1080 sanal birimde çizilir; gerçek çözünürlük dışarıdan ölçeklenir.
 */
export type Ctx = CanvasRenderingContext2D;
export type Pt = [number, number];
export type RGB = [number, number, number];

export const W = 1920;
export const H = 1080;
export const TAU = Math.PI * 2;

/* ───────────── matematik ───────────── */
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const inv = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lin = (t: number) => t;
export const inCubic = (t: number) => t * t * t;
export const outCubic = (t: number) => 1 - (1 - t) ** 3;
export const outQuint = (t: number) => 1 - (1 - t) ** 5;
export const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const outBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
export const outElastic = (t: number) =>
  t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
/** a→b aralığını 0→1'e yumuşatarak taşır */
export const seg = (t: number, a: number, b: number, e: (x: number) => number = smooth) => e(inv(a, b, t));
/** 0→1→0 pencere */
export const win = (t: number, a: number, b: number, c: number, d: number) => seg(t, a, b) * (1 - seg(t, c, d));
/** Anime gibi "ikişerli" çizim: karakterler saniyede 12 poz */
export const twos = (t: number, fps = 12) => Math.floor(t * fps + 1e-6) / fps;

export function rng(seed: number) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const noise = (x: number, seed = 0) => {
  const i = Math.floor(x);
  return lerp(hash(i + seed * 17.37), hash(i + 1 + seed * 17.37), smooth(x - i)) * 2 - 1;
};
export const noise2 = (x: number, y: number, seed = 0) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(x - i);
  const v = smooth(y - j);
  const h = (a: number, b: number) => hash(a * 13.13 + b * 71.7 + seed * 19.19);
  return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v) * 2 - 1;
};

/* ───────────── renk ───────────── */
const hexCache = new Map<string, RGB>();
export function rgb(h: string): RGB {
  let c = hexCache.get(h);
  if (!c) {
    const n = parseInt(h.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    hexCache.set(h, c);
  }
  return c;
}
export const css = (c: RGB, a = 1) =>
  a >= 1
    ? `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`
    : `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a < 0.001 ? 0 : a.toFixed(4)})`;
export const mixc = (a: RGB, b: RGB, t: number): RGB => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
export const mulc = (a: RGB, m: RGB): RGB => [
  Math.min(255, a[0] * m[0]),
  Math.min(255, a[1] * m[1]),
  Math.min(255, a[2] * m[2]),
];
export const hexa = (h: string, a: number) => css(rgb(h), a);
export const mixh = (a: string, b: string, t: number, al = 1) => css(mixc(rgb(a), rgb(b), t), al);

/* ───────────── ışık ───────────── */
export interface Light {
  /** ışık alan yüzey çarpanı */
  amb: RGB;
  /** gölge çarpanı */
  shd: RGB;
  /** kontur ışığı */
  rim: RGB;
  rimA: number;
  /** kontur ışığının yönü: 1 sağ, -1 sol */
  side: number;
}
export const LIGHT: Record<'dusk' | 'night' | 'star' | 'hush' | 'dawn' | 'dread', Light> = {
  dusk: { amb: [1.02, 0.9, 0.88], shd: [0.76, 0.56, 0.74], rim: [255, 190, 122], rimA: 0.95, side: -1 },
  night: { amb: [0.68, 0.71, 0.98], shd: [0.42, 0.43, 0.76], rim: [168, 208, 255], rimA: 0.8, side: 1 },
  star: { amb: [1.05, 0.95, 0.86], shd: [0.6, 0.5, 0.78], rim: [255, 236, 176], rimA: 0.95, side: 1 },
  hush: { amb: [0.96, 0.94, 1.03], shd: [0.72, 0.67, 0.92], rim: [255, 248, 255], rimA: 0.85, side: 1 },
  dawn: { amb: [0.86, 0.82, 1.0], shd: [0.58, 0.52, 0.82], rim: [255, 214, 190], rimA: 0.85, side: 1 },
  dread: { amb: [0.56, 0.5, 0.86], shd: [0.32, 0.27, 0.62], rim: [206, 160, 255], rimA: 0.85, side: -1 },
};
export const mixLight = (a: Light, b: Light, t: number): Light => ({
  amb: mixc(a.amb, b.amb, t),
  shd: mixc(a.shd, b.shd, t),
  rim: mixc(a.rim, b.rim, t),
  rimA: lerp(a.rimA, b.rimA, t),
  side: t < 0.5 ? a.side : b.side,
});

/* ───────────── yol yardımcıları ───────────── */
type Pathish = Path2D | Ctx;

/** Catmull-Rom → Bezier */
export function spline(p: Pathish, pts: Pt[], closed = false, move = true, k = 1 / 6) {
  const n = pts.length;
  const g = (i: number) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  if (move) p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = g(i - 1);
    const b = g(i);
    const c = g(i + 1);
    const d = g(i + 2);
    p.bezierCurveTo(
      b[0] + (c[0] - a[0]) * k,
      b[1] + (c[1] - a[1]) * k,
      c[0] - (d[0] - b[0]) * k,
      c[1] - (d[1] - b[1]) * k,
      c[0],
      c[1],
    );
  }
  if (closed) p.closePath();
}
export function blob(pts: Pt[], closed = true) {
  const p = new Path2D();
  spline(p, pts, closed);
  return p;
}
export function poly(pts: Pt[]) {
  const p = new Path2D();
  pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])));
  p.closePath();
  return p;
}
export function sample(pts: Pt[], per = 7): Pt[] {
  const n = pts.length;
  const out: Pt[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[i];
    const c = pts[i + 1];
    const d = pts[Math.min(n - 1, i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts[n - 1]);
  return out;
}
/** Değişken kalınlıklı mürekkep çizgisi — uçları incelir */
export function ink(ctx: Ctx, pts: Pt[], w: number | ((u: number) => number), color: string, per = 6) {
  const s = sample(pts, per);
  const n = s.length;
  const wf = typeof w === 'number' ? (u: number) => w * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 0.55 : w;
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = s[Math.max(0, i - 1)];
    const b = s[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    const h = wf(i / (n - 1)) / 2;
    L.push([s[i][0] - (dy / l) * h, s[i][1] + (dx / l) * h]);
    R.push([s[i][0] + (dy / l) * h, s[i][1] - (dx / l) * h]);
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
/** Doldur + kontur */
export function cel(ctx: Ctx, p: Path2D, fill: string | CanvasGradient, line?: string, lw = 3) {
  ctx.fillStyle = fill;
  ctx.fill(p);
  if (line) {
    ctx.strokeStyle = line;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke(p);
  }
}
/** Şeklin içinde, kaydırılmış kopyasının dışında kalan kenar: hem gölge hem kontur ışığı için */
export function edge(ctx: Ctx, p: Path2D, dx: number, dy: number, fill: string) {
  ctx.save();
  ctx.clip(p);
  const q = new Path2D();
  q.rect(-6000, -6000, 12000, 12000);
  q.addPath(p, { a: 1, b: 0, c: 0, d: 1, e: dx, f: dy });
  ctx.fillStyle = fill;
  ctx.fill(q, 'evenodd');
  ctx.restore();
}
/** İki ucu farklı kalınlıkta kapsül (kol, bacak) */
export function limb(a: Pt, b: Pt, ra: number, rb: number, p = new Path2D()) {
  const an = Math.atan2(b[1] - a[1], b[0] - a[0]);
  p.moveTo(a[0] + Math.cos(an + Math.PI / 2) * ra, a[1] + Math.sin(an + Math.PI / 2) * ra);
  p.arc(a[0], a[1], ra, an + Math.PI / 2, an - Math.PI / 2);
  p.arc(b[0], b[1], rb, an - Math.PI / 2, an + Math.PI / 2);
  p.closePath();
  return p;
}
export function ell(x: number, y: number, rx: number, ry: number, rot = 0) {
  const p = new Path2D();
  p.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
  return p;
}
export function star(cx: number, cy: number, R: number, r: number, n = 5, rot = -Math.PI / 2) {
  const p = new Path2D();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const q = i % 2 ? r : R;
    if (i) p.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
    else p.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
  }
  p.closePath();
  return p;
}
/** Dört kollu ince parıltı */
export function glint(ctx: Ctx, x: number, y: number, r: number, color: string, thin = 0.09, rot = 0) {
  ctx.fillStyle = color;
  ctx.fill(star(x, y, r, r * thin, 4, rot));
}
/** Yumuşak ışık hâlesi */
export function glow(ctx: Ctx, x: number, y: number, r: number, c: RGB, a = 1, mode: GlobalCompositeOperation = 'lighter') {
  if (a <= 0.003 || r <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = mode;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, css(c, a));
  g.addColorStop(0.25, css(c, a * 0.55));
  g.addColorStop(0.55, css(c, a * 0.18));
  g.addColorStop(1, css(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}
export function vgrad(ctx: Ctx, y0: number, y1: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
export function fillAll(ctx: Ctx, c: string | CanvasGradient, a = 1) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = c;
  ctx.fillRect(-400, -400, W + 800, H + 800);
  ctx.restore();
}
/** Rüzgârda dalgalanan şerit (atkı) */
export function ribbon(
  ctx: Ctx,
  base: Pt,
  o: {
    len: number;
    ang: number;
    w: number;
    amp: number;
    t: number;
    speed?: number;
    droop?: number;
    n?: number;
    base: string;
    shade: string;
    light?: string;
    line: string;
    lw?: number;
    fringe?: boolean;
    phase?: number;
  },
) {
  const n = o.n ?? 12;
  const sp = o.speed ?? 6;
  const pts: Pt[] = [];
  const dx = Math.cos(o.ang);
  const dy = Math.sin(o.ang);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const ph = o.t * sp - u * 6.2 + (o.phase ?? 0);
    const a = o.amp * u ** 0.8 * (Math.sin(ph) + 0.35 * Math.sin(ph * 1.7 + 1));
    const l = o.len * u;
    pts.push([base[0] + dx * l - dy * a, base[1] + dy * l + dx * a + (o.droop ?? 0) * u * u]);
  }
  const s = sample(pts, 3);
  const m = s.length;
  const A: Pt[] = [];
  const B: Pt[] = [];
  const slope: number[] = [];
  for (let i = 0; i < m; i++) {
    const p = s[Math.max(0, i - 1)];
    const q = s[Math.min(m - 1, i + 1)];
    const an = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const u = i / (m - 1);
    const w = o.w * (0.62 + 0.38 * smooth(clamp(u * 2.4))) * (1 + 0.1 * Math.sin(u * 9 - o.t * sp));
    A.push([s[i][0] + Math.sin(an) * w * 0.5, s[i][1] - Math.cos(an) * w * 0.5]);
    B.push([s[i][0] - Math.sin(an) * w * 0.5, s[i][1] + Math.cos(an) * w * 0.5]);
    slope.push(Math.sin(an - o.ang));
  }
  const body = poly([...A, ...B.slice().reverse()]);
  const lw = o.lw ?? 3;
  if (o.fringe !== false) {
    const e = m - 1;
    const an = Math.atan2(s[e][1] - s[e - 2][1], s[e][0] - s[e - 2][0]);
    ctx.lineCap = 'round';
    for (let k = 0; k <= 5; k++) {
      const v = k / 5;
      const x = lerp(A[e][0], B[e][0], v);
      const y = lerp(A[e][1], B[e][1], v);
      const l = o.w * 0.42;
      const aa = an + Math.sin(o.t * sp + k) * 0.18;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(aa) * l, y + Math.sin(aa) * l);
      ctx.strokeStyle = o.line;
      ctx.lineWidth = o.w * 0.13 + lw;
      ctx.stroke();
      ctx.strokeStyle = o.shade;
      ctx.lineWidth = o.w * 0.13;
      ctx.stroke();
    }
  }
  cel(ctx, body, o.base, o.line, lw * 2);
  ctx.fillStyle = o.base;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  // eğimin işaretine göre bitişik kıvrımlar: gölge ve ışık tek parça çokgen
  const band = (test: (v: number) => boolean, fill: string, inset: number) => {
    let i = 0;
    while (i < m) {
      if (!test(slope[i])) {
        i++;
        continue;
      }
      let j = i;
      while (j + 1 < m && test(slope[j + 1])) j++;
      if (j - i >= 2) {
        const top: Pt[] = [];
        const bot: Pt[] = [];
        for (let k = i; k <= j; k++) {
          const v = Math.sin((Math.PI * (k - i)) / (j - i)) ** 0.7;
          const mid = inset;
          top.push([lerp(B[k][0], A[k][0], mid * v), lerp(B[k][1], A[k][1], mid * v)]);
          bot.push(B[k]);
        }
        ctx.fillStyle = fill;
        ctx.fill(poly([...top, ...bot.reverse()]));
      }
      i = j + 1;
    }
  };
  band((v) => v > 0.05, o.shade, 0.86);
  if (o.light) {
    A.forEach((q, i) => {
      const b = B[i];
      A[i] = b;
      B[i] = q;
    });
    band((v) => v < -0.22, o.light, 0.34);
  }
  ctx.restore();
}

/* ───────────── katman önbelleği ───────────── */
let layerScale = 1;
const layers = new Map<string, HTMLCanvasElement>();
const MAX_LAYERS = 46;

/** Katmanlar çizildikleri ölçekle birlikte saklanır; pencere değişince eskiler temizlenir */
export function setLayerScale(s: number) {
  layerScale = Math.round(s * 1000) / 1000;
}
export const getLayerScale = () => layerScale;
export function purgeLayers(keep: number[]) {
  const ok = keep.map((k) => `${Math.round(k * 1000) / 1000}|`);
  for (const k of [...layers.keys()]) if (!ok.some((q) => k.startsWith(q))) layers.delete(k);
}
export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
/** Bir kez çizilip saklanan arka plan katmanı. q: kalite çarpanı */
export function layer(name: string, w: number, h: number, draw: (c: Ctx) => void, q = 1) {
  const key = `${layerScale}|${name}`;
  let c = layers.get(key);
  if (c) {
    layers.delete(key);
    layers.set(key, c);
    return c;
  }
  c = makeCanvas(w * layerScale * q, h * layerScale * q);
  const x = c.getContext('2d')!;
  x.scale(c.width / w, c.height / h);
  draw(x);
  layers.set(key, c);
  if (layers.size > MAX_LAYERS) {
    const first = layers.keys().next().value;
    if (first !== undefined) layers.delete(first);
  }
  return c;
}
let groupCv: HTMLCanvasElement | null = null;
/** Parçaları üst üste binen bir çizimi tek saydamlıkla basar */
export function group(ctx: Ctx, a: number, f: (c: Ctx) => void) {
  if (a <= 0.003) return;
  const { width, height } = ctx.canvas;
  if (!groupCv || groupCv.width !== width || groupCv.height !== height) groupCv = makeCanvas(width, height);
  const x = groupCv.getContext('2d')!;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, width, height);
  x.setTransform(ctx.getTransform());
  f(x);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= a;
  ctx.drawImage(groupCv, 0, 0);
  ctx.restore();
}
export function blit(ctx: Ctx, c: HTMLCanvasElement, x = 0, y = 0, w = W, h = H, a = 1) {
  if (a <= 0) return;
  const g = ctx.globalAlpha;
  ctx.globalAlpha = g * a;
  ctx.drawImage(c, x, y, w, h);
  ctx.globalAlpha = g;
}
/** Bir katmanı küçültüp büyüterek alan derinliği bulanıklığı üretir */
export function blurred(name: string, w: number, h: number, draw: (c: Ctx) => void, amount = 10) {
  const key = `${layerScale}|${name}`;
  let c = layers.get(key);
  if (c) return c;
  const sw = Math.max(24, Math.round(w / amount));
  const sh = Math.max(14, Math.round(h / amount));
  let a = makeCanvas(w / 2, h / 2);
  let x = a.getContext('2d')!;
  x.scale(0.5, 0.5);
  draw(x);
  // kademeli küçült
  while (a.width > sw * 2) {
    const b = makeCanvas(a.width / 2, a.height / 2);
    x = b.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    x.drawImage(a, 0, 0, b.width, b.height);
    a = b;
  }
  const s = makeCanvas(sw, sh);
  x = s.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(a, 0, 0, sw, sh);
  for (let k = 0; k < 2; k++)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      x.globalAlpha = 0.3;
      x.drawImage(s, dx, dy);
    }
  // kademeli büyüt
  let up = s;
  while (up.width < w / 4) {
    const b = makeCanvas(up.width * 2, up.height * 2);
    x = b.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    x.drawImage(up, 0, 0, b.width, b.height);
    up = b;
  }
  c = up;
  layers.set(key, c);
  return c;
}
