/** Yardımcı oyuncular: Simit (kedi), Zerre (yıldız), Karaltı (dev ve küçük hâli). */
import {
  type Ctx,
  type Light,
  type Pt,
  type RGB,
  TAU,
  blob,
  cel,
  clamp,
  css,
  edge,
  ell,
  glint,
  glow,
  hash,
  ink,
  lerp,
  limb,
  mixc,
  mulc,
  noise,
  noise2,
  poly,
  rgb,
  ribbon,
  sample,
  star,
} from './core';

/* ════════════ SİMİT ════════════ */
export interface Cat {
  x: number;
  y: number;
  s: number;
  t: number;
  light: Light;
  view?: 'front' | 'back' | 'head';
  mood?: 'calm' | 'curious' | 'panic' | 'happy';
  look?: Pt;
  tilt?: number;
  meow?: number;
  blink?: boolean;
  /** kapüşondan çıkan patiler */
  paws?: boolean;
  /** yalnız baş */
  headOnly?: boolean;
}
export function drawSimit(ctx: Ctx, o: Cat) {
  const L = o.light;
  const C = (h: string) => css(mulc(rgb(h), L.amb));
  const D = (h: string, g: string) => css(mixc(mulc(rgb(g), L.amb), mulc(rgb(h), L.shd), 0.5));
  const fur = C('#f7a24d');
  const furD = D('#f7a24d', '#c0632f');
  const stripe = C('#d06a2c');
  const white = C('#fff5e6');
  const whiteD = D('#fff5e6', '#cdb2bd');
  const line = css(mulc(rgb('#3d1b2c'), mixc(L.amb, [1, 1, 1], 0.3)));
  const rim = css(L.rim, L.rimA);
  const LW = 4;
  const t = o.t;
  const view = o.view ?? 'front';
  const mood = o.mood ?? 'calm';
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.s, o.s);

  const chain = (pts: Pt[], r0: number, r1: number) => {
    const s = sample(pts, 5);
    const p = new Path2D();
    for (let i = 0; i < s.length - 1; i++) {
      const u = i / (s.length - 1);
      limb(s[i], s[i + 1], lerp(r0, r1, u), lerp(r0, r1, u + 1 / s.length), p);
    }
    cel(ctx, p, fur, line, LW * 2);
    ctx.fillStyle = fur;
    ctx.fill(p);
    ctx.save();
    ctx.clip(p);
    for (let i = 4; i < s.length; i += 5) {
      const u = i / s.length;
      const a = s[i - 1];
      const b = s[i];
      const an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2;
      const w = lerp(r0, r1, u) + 4;
      ink(ctx, [[b[0] - Math.cos(an) * w, b[1] - Math.sin(an) * w], b, [b[0] + Math.cos(an) * w, b[1] + Math.sin(an) * w]], 9, stripe);
    }
    ctx.restore();
  };

  if (view !== 'head' && !o.headOnly) {
    const sw = Math.sin(t * 1.9) * 26;
    const back = view === 'back';
    chain(
      back
        ? [[34, 224], [96, 246], [150, 232], [184, 190 + sw * 0.4], [180 + sw * 0.6, 146 + sw * 0.3]]
        : [[70, 226], [124, 238], [160, 214], [164, 176 + sw * 0.3], [146 + sw * 0.4, 146]],
      15,
      12,
    );
    const br = Math.sin(t * 2.2) * 2;
    const body = blob([
      [-52, 40],
      [-84 - br, 108],
      [-108 - br, 178],
      [-98, 230],
      [-44, 246],
      [44, 246],
      [98, 230],
      [108 + br, 178],
      [84 + br, 108],
      [52, 40],
    ]);
    cel(ctx, body, fur, line, LW);
    edge(ctx, body, L.side * 24, -10, furD);
    ctx.save();
    ctx.clip(body);
    if (back) {
      for (let i = 0; i < 5; i++) {
        const y = 78 + i * 32;
        const w = 22 + i * 5;
        ink(ctx, [[-w, y - 5], [0, y + 6], [w, y - 5]], (u) => 11 * Math.sin(Math.PI * u) ** 0.8 + 0.5, stripe);
      }
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) ink(ctx, [[s * 112, 126 + i * 34], [s * 84, 134 + i * 34], [s * 66, 130 + i * 34]], (u) => 11 * (1 - u) + 1, stripe);
      ink(ctx, [[-84, 176], [-62, 214], [-70, 244]], 3.5, line);
      ink(ctx, [[84, 176], [62, 214], [70, 244]], 3.5, line);
    } else {
      const bib = blob([[-34, 40], [-46, 100], [-34, 158], [0, 178], [34, 158], [46, 100], [34, 40]]);
      ctx.fillStyle = white;
      ctx.fill(bib);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) ink(ctx, [[s * 116, 120 + i * 36], [s * 88, 130 + i * 36], [s * 68, 126 + i * 36]], (u) => 12 * (1 - u) + 1, stripe);
      ink(ctx, [[0, 180], [0, 212], [0, 244]], 3.4, line);
      ink(ctx, [[-44, 178], [-50, 216], [-52, 240]], 3.4, line);
      ink(ctx, [[44, 178], [50, 216], [52, 240]], 3.4, line);
    }
    ctx.restore();
    edge(ctx, body, -L.side * 5, 3, rim);
    if (!back)
      for (const s of [-1, 1]) {
        const paw = ell(s * 26, 238, 26, 14);
        cel(ctx, paw, white, line, LW);
        edge(ctx, paw, 0, -5, whiteD);
        ink(ctx, [[s * 26 - 8, 234], [s * 26 - 8, 248]], 2.5, line);
        ink(ctx, [[s * 26 + 8, 234], [s * 26 + 8, 248]], 2.5, line);
      }
  }

  /* baş */
  ctx.save();
  ctx.translate(0, 40);
  ctx.rotate((o.tilt ?? 0) + Math.sin(t * 1.3) * 0.02);
  ctx.translate(0, -40);
  const twitch = noise(t * 1.7, 4) > 0.55 ? Math.sin(t * 40) * 0.09 : 0;
  const flat = mood === 'panic' ? 0.42 : 0;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 50, -52);
    ctx.rotate(s * flat + (s > 0 ? twitch : 0));
    ctx.scale(s, 1);
    const ear = new Path2D();
    ear.moveTo(36, 26);
    ear.quadraticCurveTo(48, -26, 32, -62);
    ear.quadraticCurveTo(-2, -48, -30, -12);
    ear.quadraticCurveTo(0, 20, 36, 26);
    cel(ctx, ear, fur, line, LW);
    if (view !== 'back') {
      const inr = new Path2D();
      inr.moveTo(26, 14);
      inr.quadraticCurveTo(36, -18, 26, -44);
      inr.quadraticCurveTo(4, -30, -14, -8);
      inr.closePath();
      ctx.fillStyle = C('#f3a899');
      ctx.fill(inr);
    } else ink(ctx, [[20, -30], [14, -10], [16, 8]], 6, stripe);
    ctx.restore();
  }
  const head = blob([
    [-94, 8],
    [-88, -32],
    [-60, -64],
    [0, -75],
    [60, -64],
    [88, -32],
    [94, 8],
    [88, 38],
    [60, 64],
    [0, 75],
    [-60, 64],
    [-88, 38],
  ]);
  cel(ctx, head, fur, line, LW);
  edge(ctx, head, L.side * 13, -11, furD);
  ctx.save();
  ctx.clip(head);
  for (const [x, l] of [
    [-24, 30],
    [0, 40],
    [24, 30],
  ])
    ink(ctx, [[x * 0.9, -80], [x, -56], [x * 0.9, -76 + l + 10]], (u) => 11 * (1 - u) ** 0.7 + 0.6, stripe);
  for (const s of [-1, 1]) {
    ink(ctx, [[s * 100, 2], [s * 78, 8], [s * 64, 6]], (u) => 9 * (1 - u) + 0.6, stripe);
    ink(ctx, [[s * 98, 26], [s * 78, 28], [s * 66, 24]], (u) => 9 * (1 - u) + 0.6, stripe);
    if (view === 'back') ink(ctx, [[s * 60, -70], [s * 58, -30], [s * 50, 0]], (u) => 10 * (1 - u) + 0.6, stripe);
  }
  if (view === 'back') for (let i = 0; i < 2; i++) ink(ctx, [[-24, 24 + i * 24], [0, 32 + i * 24], [24, 24 + i * 24]], 8, stripe);
  ctx.restore();
  edge(ctx, head, -L.side * 5, 4, rim);

  if (view !== 'back') {
    const [lx, ly] = o.look ?? [0, 0];
    const mz = blob([[-40, 34], [-28, 16], [0, 12], [28, 16], [40, 34], [26, 54], [0, 58], [-26, 54]]);
    ctx.fillStyle = white;
    ctx.fill(mz);
    for (const s of [-1, 1]) {
      const ex = s * 38;
      const ey = -4;
      if (o.blink && mood !== 'panic') {
        ink(ctx, [[ex - 17, ey + 1], [ex, ey + 6], [ex + 17, ey + 1]], 5, line);
      } else if (mood === 'happy') {
        ink(ctx, [[ex - 19, ey + 8], [ex, ey - 11], [ex + 19, ey + 8]], 5.5, line);
      } else if (mood === 'panic') {
        const j = Math.sin(t * 50 + s) * 1.2;
        cel(ctx, ell(ex, ey - 4, 27, 29), C('#ffffff'), line, LW);
        ctx.fillStyle = line;
        ctx.fill(ell(ex + lx * 9 + j, ey - 4 + ly * 8, 6, 7));
      } else {
        const e = ell(ex, ey, 20, 20);
        const g = ctx.createLinearGradient(0, ey - 20, 0, ey + 20);
        g.addColorStop(0, C('#8fae4a'));
        g.addColorStop(1, C('#f6e79a'));
        cel(ctx, e, g, line, LW);
        ctx.save();
        ctx.clip(e);
        const big = mood === 'curious';
        ctx.fillStyle = C('#1c1024');
        ctx.fill(ell(ex + lx * 7, ey + ly * 6, big ? 13 : 6, big ? 15 : 15));
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        ctx.fill(ell(ex + lx * 7 - 5, ey + ly * 6 - 7, 4.6, 5.6));
        if (!big) {
          ctx.fillStyle = fur;
          ctx.fillRect(ex - 24, ey - 24, 48, 17);
        }
        ctx.restore();
        if (!big) ink(ctx, [[ex - 21, ey - 6], [ex, ey - 8], [ex + 21, ey - 6]], 5, line);
      }
    }
    const nose = poly([[-9, 15], [9, 15], [0, 25]]);
    cel(ctx, nose, C('#f0817f'), line, 3);
    const mw = o.meow ?? 0;
    if (mw > 0.08 || mood === 'panic') {
      const h = mood === 'panic' ? 26 + Math.sin(t * 30) * 4 : 20 * mw;
      const w = mood === 'panic' ? 26 : 13;
      const m = blob([[-w, 32], [0, 29], [w, 32], [w * 0.8, 34 + h], [0, 38 + h], [-w * 0.8, 34 + h]]);
      cel(ctx, m, C('#84263f'), line, 3.2);
      ctx.save();
      ctx.clip(m);
      ctx.fillStyle = C('#ef7b7d');
      ctx.fill(ell(0, 40 + h, w * 0.7, h * 0.42));
      ctx.fillStyle = C('#ffffff');
      ctx.fill(poly([[-w * 0.7, 28], [-w * 0.35, 28], [-w * 0.5, 40]]));
      ctx.fill(poly([[w * 0.7, 28], [w * 0.35, 28], [w * 0.5, 40]]));
      ctx.restore();
    } else {
      ink(ctx, [[0, 24], [0, 32], [-9, 40], [-23, 34]], 3.6, line);
      ink(ctx, [[0, 24], [0, 32], [9, 40], [23, 34]], 3.6, line);
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const w = Math.sin(t * 3 + i) * 2;
        ink(ctx, [[s * 48, 26 + i * 9], [s * 86, 18 + i * 13 + w], [s * 122, 16 + i * 17 + w]], (u) => 2.8 * (1 - u) + 0.4, white);
      }
  }
  ctx.restore();
  if (o.paws)
    for (const s of [-1, 1]) {
      const pw = blob([[s * 34, 62], [s * 62, 60], [s * 72, 80], [s * 62, 102], [s * 38, 102], [s * 28, 82]]);
      cel(ctx, pw, white, line, LW);
      ink(ctx, [[s * 46, 86], [s * 45, 101]], 2.8, line);
      ink(ctx, [[s * 58, 86], [s * 58, 100]], 2.8, line);
    }
  ctx.restore();
}

/* ════════════ ZERRE ════════════ */
export type ZMood = 'calm' | 'happy' | 'sad' | 'brave' | 'weak' | 'wow' | 'sneeze';
export interface Spark {
  x: number;
  y: number;
  s: number;
  t: number;
  mood?: ZMood;
  glow?: number;
  rot?: number;
  squash?: number;
  look?: Pt;
  talk?: number;
  /** 0 = sönük, 1 = tam ışık */
  life?: number;
  blink?: boolean;
}
const WARM: RGB = [255, 214, 120];
export function drawZerre(ctx: Ctx, o: Spark) {
  const t = o.t;
  const life = o.life ?? 1;
  const m = o.mood ?? 'calm';
  const pulse = 1 + 0.06 * Math.sin(t * 5);
  const gl = (o.glow ?? 1) * life;
  glow(ctx, o.x, o.y, 330 * o.s * pulse, WARM, 0.5 * gl);
  glow(ctx, o.x, o.y, 130 * o.s * pulse, [255, 240, 190], 0.75 * gl);
  ctx.save();
  ctx.translate(o.x, o.y);
  // ışın haçı
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glint(ctx, 0, 0, 190 * o.s * pulse * gl, css([255, 236, 170], 0.34 * gl), 0.05, Math.PI / 4 + Math.sin(t * 0.7) * 0.1);
  glint(ctx, 0, 0, 250 * o.s * pulse * gl, css([255, 246, 210], 0.4 * gl), 0.035, Math.sin(t * 0.7) * 0.1);
  ctx.restore();
  const q = o.squash ?? 0;
  ctx.scale(o.s * (1 + q), o.s * (1 - q));
  ctx.rotate(o.rot ?? Math.sin(t * 1.7) * 0.08);
  const body = new Path2D();
  const R = 84;
  const r = 40;
  const P = (a: number, d: number): Pt => [Math.cos(a) * d, Math.sin(a) * d];
  const w = Math.sin(t * 6) * 1.6;
  const a0 = -Math.PI / 2 - TAU / 10;
  const st = P(a0, r);
  body.moveTo(st[0], st[1]);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * TAU) / 5;
    const c1 = P(a - 0.2, R * 0.98 + w * (i % 2 ? 1 : -1));
    const c2 = P(a + 0.2, R * 0.98 + w * (i % 2 ? 1 : -1));
    const e = P(a + TAU / 10, r);
    body.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
  }
  body.closePath();
  const g = ctx.createRadialGradient(-6, -10, 4, 0, 0, 78);
  const dim: RGB = [122, 112, 168];
  const K = (h: string) => css(mixc(dim, rgb(h), 0.25 + 0.75 * life));
  g.addColorStop(0, K('#fffef4'));
  g.addColorStop(0.5, K('#ffeeac'));
  g.addColorStop(1, K('#ffbf4a'));
  ctx.lineJoin = 'round';
  cel(ctx, body, g, K('#c4662c'), 4.6);
  edge(ctx, body, 5, -9, css(mixc(dim, [255, 176, 64], life), 0.55));
  edge(ctx, body, -4, 5, 'rgba(255,255,255,.75)');
  // yüz
  const ink2 = K('#5b2b22');
  const [lx, ly] = o.look ?? [0, 0];
  for (const s of [-1, 1]) {
    const x = s * 17 + lx * 6;
    const y = -3 + ly * 5;
    if (m === 'happy') ink(ctx, [[x - 9, y + 4], [x, y - 7], [x + 9, y + 4]], 5, ink2);
    else if (m === 'sneeze') {
      ink(ctx, [[x - s * 8, y - 7], [x + s * 6, y], [x - s * 8, y + 7]].map((p): Pt => [p[0], p[1]]), 4.4, ink2);
    } else if (m === 'weak' || o.blink) ink(ctx, [[x - 9, y], [x, y + 4], [x + 9, y]], 4.6, ink2);
    else {
      const big = m === 'wow' ? 1.25 : 1;
      ctx.fillStyle = ink2;
      ctx.fill(ell(x, y, 7.4 * big, 11.5 * big));
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.fill(ell(x - 2.4, y - 5, 3, 3.8));
      ctx.fillStyle = 'rgba(255,200,140,.8)';
      ctx.fill(ell(x + 1.5, y + 6, 2.6, 2.4));
      if (m === 'sad') ink(ctx, [[x - s * 10, y - 18], [x + s * 8, y - 13]], 3.4, ink2);
      if (m === 'brave') ink(ctx, [[x - s * 10, y - 12], [x + s * 9, y - 19]], 4.4, ink2);
    }
    ctx.fillStyle = css([255, 128, 104], 0.5 * (0.4 + 0.6 * life));
    ctx.fill(ell(s * 31 + lx * 5, 12, 8, 5));
  }
  const mx = lx * 6;
  const my = 13 + ly * 4;
  const tk = o.talk ?? 0;
  if (tk > 0.1 || m === 'wow') {
    const h = m === 'wow' ? 8 : 3 + 8 * tk;
    cel(ctx, ell(mx, my + 1, 6.5, h), K('#8c2f34'), ink2, 2.4);
  } else if (m === 'sad' || m === 'weak') ink(ctx, [[mx - 7, my + 4], [mx, my], [mx + 7, my + 4]], 3.6, ink2);
  else ink(ctx, [[mx - 8, my - 1], [mx, my + 4], [mx + 8, my - 1]], 3.6, ink2);
  ctx.restore();
  // çevresinde dönen kıvılcımlar
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const a = t * (0.5 + hash(i) * 0.8) + i * 1.9;
    const d = (96 + 60 * hash(i + 9) + 12 * Math.sin(t * 2 + i)) * o.s;
    const f = 0.5 + 0.5 * Math.sin(t * 5 + i * 2.1);
    glint(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.8, (7 + 9 * hash(i + 3)) * o.s * (0.5 + f), css([255, 238, 180], 0.9 * f * gl), 0.16);
  }
  ctx.restore();
}

/* ════════════ KARALTI (dev) ════════════ */
export interface Dark {
  x: number;
  y: number;
  s: number;
  t: number;
  eye?: number;
  look?: Pt;
  rage?: number;
  mouth?: number;
  /** içindeki yutulmuş yıldızların parlaklığı */
  stars?: number;
  alpha?: number;
  /** 0→1 çözülme */
  fade?: number;
}
const PROFILE: Pt[] = [
  [-820, 60],
  [-660, -130],
  [-560, -300],
  [-430, -430],
  [-270, -505],
  [-222, -600],
  [-226, -720],
  [-170, -836],
  [-78, -896],
  [0, -908],
  [78, -896],
  [170, -836],
  [226, -720],
  [222, -600],
  [270, -505],
  [430, -430],
  [560, -300],
  [660, -130],
  [820, 60],
];
export function drawKaralti(ctx: Ctx, o: Dark) {
  const t = o.t;
  const rage = o.rage ?? 0;
  const fade = o.fade ?? 0;
  const [lx, ly] = o.look ?? [0, 0];
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.s, o.s);
  ctx.globalAlpha *= (o.alpha ?? 1) * (1 - fade);
  // silueti gökten ayıran mor hâle
  glow(ctx, 0, -600, 1050, [126, 84, 240], 0.42);
  const jag = 26 + rage * 34;
  const contour = (k: number, sc: number): Pt[] =>
    PROFILE.map(([x, y], i) => {
      const n = noise2(i * 0.83, t * (0.9 + rage) + k * 7, k) * jag;
      const m = noise2(i * 0.83 + 40, t * (0.8 + rage) + k * 5, k) * jag;
      return [x * sc + n, (y + 420) * sc - 420 + m] as Pt;
    });
  // dış dumanlar
  const cols = ['#4a2f86', '#2c1c5c', '#170d36'];
  [1.12, 1.07, 1.03].forEach((sc, k) => {
    const p = blob([...contour(k, sc), [820, 260], [-820, 260]]);
    ctx.fillStyle = hexA(cols[k], [0.2, 0.38, 0.75][k]);
    ctx.fill(p);
  });
  // kenar alevleri
  const base = contour(3, 1);
  const s = sample(base, 5);
  ctx.fillStyle = '#0a0618';
  for (let i = 2; i < s.length - 2; i += 1) {
    const a = s[i - 1];
    const b = s[i + 1];
    const an = Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2;
    const len = (34 + 70 * hash(i * 3.1) + 26 * Math.sin(t * 5 + i * 1.7)) * (0.7 + rage * 0.7);
    const bend = an + Math.sin(t * 3 + i * 0.7) * 0.5 - 0.45 * Math.sign(s[i][0]) * -1;
    const q = new Path2D();
    q.moveTo(s[i][0] + Math.cos(an + 1.57) * 26, s[i][1] + Math.sin(an + 1.57) * 26);
    q.quadraticCurveTo(s[i][0] + Math.cos(an) * len * 0.6, s[i][1] + Math.sin(an) * len * 0.6, s[i][0] + Math.cos(bend) * len, s[i][1] + Math.sin(bend) * len - len * 0.4);
    q.quadraticCurveTo(s[i][0] + Math.cos(an) * len * 0.3, s[i][1] + Math.sin(an) * len * 0.3, s[i][0] - Math.cos(an + 1.57) * 26, s[i][1] - Math.sin(an + 1.57) * 26);
    ctx.fill(q);
  }
  // boynuz gibi iki duman
  for (const sd of [-1, 1]) {
    const sway = Math.sin(t * 1.8 + sd) * 24;
    const h = new Path2D();
    h.moveTo(sd * 60, -880);
    h.bezierCurveTo(sd * 90, -990, sd * 210 + sway, -1010, sd * 236 + sway, -1130);
    h.bezierCurveTo(sd * 280 + sway, -990, sd * 220, -880, sd * 176, -800);
    h.closePath();
    ctx.fill(h);
  }
  const body = blob([...base, [820, 260], [-820, 260]]);
  const g = ctx.createLinearGradient(0, -900, 0, 160);
  g.addColorStop(0, '#0a0618');
  g.addColorStop(0.45, '#120a2c');
  g.addColorStop(1, '#1f1346');
  ctx.fillStyle = g;
  ctx.fill(body);

  // yutulmuş yıldızlar
  const st = o.stars ?? 0.7;
  if (st > 0) {
    ctx.save();
    ctx.clip(body);
    ctx.globalCompositeOperation = 'lighter';
    const bg = ctx.createRadialGradient(0, -220, 20, 0, -220, 460);
    bg.addColorStop(0, css([120, 84, 200], 0.34 * st));
    bg.addColorStop(1, css([60, 40, 140], 0));
    ctx.fillStyle = bg;
    ctx.fillRect(-520, -640, 1040, 860);
    for (let i = 0; i < 90; i++) {
      const a = hash(i) * TAU + t * (0.05 + 0.1 * hash(i + 5));
      const d = 60 + 400 * Math.sqrt(hash(i + 50));
      const x = Math.cos(a) * d;
      const y = -190 + Math.sin(a) * d * 0.68;
      const f = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3 + i * 2.3));
      const big = hash(i + 80) > 0.86;
      const c: RGB = hash(i + 7) > 0.5 ? [255, 226, 160] : [176, 200, 255];
      if (big) {
        glint(ctx, x, y, 20 + 12 * f, css(c, 0.9 * f * st), 0.13);
        glow(ctx, x, y, 42, c, 0.4 * f * st);
      } else {
        ctx.fillStyle = css(c, 0.75 * f * st);
        ctx.fill(ell(x, y, 2 + 3 * hash(i + 31), 2 + 3 * hash(i + 31)));
      }
    }
    ctx.restore();
  }

  // gözler
  const eo = o.eye ?? 1;
  if (eo > 0.02) {
    for (const sd of [-1, 1]) {
      ctx.save();
      ctx.translate(sd * 104 + lx * 24, -690 + ly * 22);
      glow(ctx, 0, 0, 230, [190, 170, 255], 0.55 * eo);
      ctx.scale(sd, 1);
      ctx.rotate(rage * 0.34);
      ctx.scale(1, Math.max(0.03, eo));
      const e = new Path2D();
      e.moveTo(-60, 14);
      e.bezierCurveTo(-36, -30 + rage * 14, 30, -46, 74, -22);
      e.bezierCurveTo(58, 34, -10, 44, -60, 14);
      e.closePath();
      const eg = ctx.createRadialGradient(8, -4, 4, 8, -4, 78);
      eg.addColorStop(0, '#ffffff');
      eg.addColorStop(0.55, '#efe8ff');
      eg.addColorStop(1, '#a78cf0');
      ctx.fillStyle = eg;
      ctx.fill(e);
      ctx.restore();
    }
  }
  // ağız: içinde yıldızlı boşluk
  const mo = o.mouth ?? 0;
  if (mo > 0.02) {
    const mp: Pt[] = [];
    const n = 9;
    for (let i = 0; i <= n; i++) mp.push([lerp(-150, 150, i / n), -575 + (i % 2 ? 20 : -14) * mo - 16 * mo]);
    for (let i = n; i >= 0; i--) mp.push([lerp(-138, 138, i / n), -575 + 130 * mo * Math.sin((Math.PI * i) / n) + (i % 2 ? -20 : 12) * mo]);
    const mg = ctx.createLinearGradient(0, -600, 0, -440);
    mg.addColorStop(0, '#8a5cf0');
    mg.addColorStop(1, '#e8d8ff');
    ctx.fillStyle = mg;
    ctx.fill(poly(mp));
    glow(ctx, 0, -530, 260, [170, 130, 255], 0.5 * mo);
  }
  ctx.restore();
}
const hexA = (h: string, a: number) => css(rgb(h), a);

/** Karaltı'nın uzanan kolu */
export function tendril(ctx: Ctx, from: Pt, to: Pt, t: number, seed: number, w: number, curl = 60) {
  const n = 9;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = Math.sin(u * 5 - t * 7 + seed * 2.1) * curl * Math.sin(Math.PI * Math.min(1, u * 1.05)) + noise(u * 3 + t * 2, seed) * curl * 0.4 * u;
    pts.push([from[0] + dx * u + nx * a, from[1] + dy * u + ny * a]);
  }
  w *= 1.3;
  ink(ctx, pts, (u) => w * 1.5 * (1 - u) ** 0.62 + 14, 'rgba(84,54,170,.4)', 5);
  ink(ctx, pts, (u) => w * (1 - u) ** 0.62 + 5, '#0a0618', 5);
  const s = sample(pts, 4);
  // pençe
  {
    const e = s.length - 1;
    const an = Math.atan2(s[e][1] - s[e - 3][1], s[e][0] - s[e - 3][0]);
    for (const q of [-0.75, -0.1, 0.55]) {
      const c = Math.sin(t * 6 + seed + q * 4) * 0.2;
      const le = w * 0.62 + 18;
      ink(
        ctx,
        [
          [s[e - 3][0], s[e - 3][1]],
          [s[e][0] + Math.cos(an + q) * le * 0.6, s[e][1] + Math.sin(an + q) * le * 0.6],
          [s[e][0] + Math.cos(an + q * 0.4 + c) * le * 1.35, s[e][1] + Math.sin(an + q * 0.4 + c) * le * 1.35],
        ],
        (u) => (w * 0.2 + 9) * (1 - u) + 1,
        '#0a0618',
        4,
      );
    }
  }
  // sırtta mor ışık
  const up = ny > 0 ? -1 : 1;
  ink(
    ctx,
    pts.map((p, i): Pt => {
      const o = (w * (1 - i / n) ** 0.62 * 0.5 - 2) * up;
      return [p[0] + nx * o, p[1] + ny * o];
    }),
    (u) => 5 * (1 - u) + 1,
    'rgba(168,132,255,.6)',
    5,
  );
  ctx.fillStyle = '#0a0618';
  for (let i = 3; i < s.length - 6; i += 4) {
    const u = i / s.length;
    const an = Math.atan2(s[i + 1][1] - s[i - 1][1], s[i + 1][0] - s[i - 1][0]);
    const sd = i % 8 === 3 ? 1 : -1;
    const ww = w * (1 - u) ** 0.62 * 0.5;
    const le = ww * 0.7 + 12;
    const p0: Pt = [s[i][0] - Math.sin(an) * ww * sd * 0.8, s[i][1] + Math.cos(an) * ww * sd * 0.8];
    ctx.fill(
      poly([
        [p0[0] - Math.cos(an) * 14, p0[1] - Math.sin(an) * 14],
        [p0[0] - Math.sin(an) * le * sd + Math.cos(an) * le * 0.9, p0[1] + Math.cos(an) * le * sd + Math.sin(an) * le * 0.9],
        [p0[0] + Math.cos(an) * 14, p0[1] + Math.sin(an) * 14],
      ]),
    );
  }
}

/* ════════════ KÜÇÜK KARALTI ════════════ */
export interface Mini {
  x: number;
  y: number;
  s: number;
  t: number;
  eye?: number;
  look?: Pt;
  hug?: boolean;
  scarf?: number;
  tear?: number;
  smile?: number;
  arms?: number;
}
export function drawMini(ctx: Ctx, o: Mini) {
  const t = o.t;
  const w = (i: number, k = 1) => noise2(i * 1.7, t * 1.6, 3) * 5 * k;
  const [lx, ly] = o.look ?? [0, 0];
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.s, o.s);
  const br = Math.sin(t * 2.4) * 2;
  // yumuşak karanlık hâle
  const hg = ctx.createRadialGradient(0, -80, 40, 0, -80, 170);
  hg.addColorStop(0, 'rgba(38,22,86,.45)');
  hg.addColorStop(1, 'rgba(38,22,86,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(-180, -260, 360, 360);
  const sway = Math.sin(t * 2.1) * 9;
  const body = blob([
    [-60, 2 + w(1)],
    [-76 + w(2), -38],
    [-70 + w(3), -96 - br],
    [-44, -140 - br],
    [-18, -160 - br],
    [6 + sway * 0.4, -184 - br],
    [26 + sway, -214 - br],
    [24 + sway * 0.5, -180 - br],
    [30, -154 - br],
    [54, -128 - br],
    [72 + w(4), -88 - br],
    [76 + w(5), -36],
    [60, 2 + w(6)],
    [36, -6 + w(7)],
    [14, 8 + w(8)],
    [-12, -5 + w(9)],
    [-36, 7 + w(10)],
  ]);
  const g = ctx.createLinearGradient(0, -200, 0, 10);
  g.addColorStop(0, '#3a2875');
  g.addColorStop(0.5, '#23164f');
  g.addColorStop(1, '#170d38');
  cel(ctx, body, g, '#0b0522', 4);
  edge(ctx, body, -7, 6, 'rgba(196,176,255,.75)');
  edge(ctx, body, 16, -10, 'rgba(9,4,28,.5)');
  // yanaklarda minik yıldız tozu
  for (let i = 0; i < 9; i++) {
    const f = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.9);
    ctx.fillStyle = `rgba(220,206,255,${0.5 * f})`;
    ctx.fill(ell(-50 + hash(i) * 100, -18 - hash(i + 4) * 50, 1.8, 1.8));
  }
  // gözler
  const eo = o.eye ?? 1;
  for (const s of [-1, 1]) {
    const x = s * 27 + lx * 8;
    const y = -98 - br + ly * 7;
    if (o.smile && o.smile > 0.5) {
      ink(ctx, [[x - 16, y + 6], [x, y - 10], [x + 16, y + 6]], 6.5, '#f7f2ff');
    } else if (eo < 0.15) ink(ctx, [[x - 15, y + 2], [x, y + 8], [x + 15, y + 2]], 6, '#f7f2ff');
    else {
      glow(ctx, x, y, 44, [200, 184, 255], 0.35);
      const e = ell(x, y, 17, 21 * eo);
      ctx.fillStyle = '#fbf8ff';
      ctx.fill(e);
      ctx.save();
      ctx.clip(e);
      ctx.fillStyle = '#5b3fb4';
      ctx.fill(ell(x + lx * 5, y + ly * 6 + 1, 11, 14));
      ctx.fillStyle = '#1a0f40';
      ctx.fill(ell(x + lx * 5, y + ly * 6 + 1, 7, 9.5));
      ctx.fillStyle = '#fff';
      ctx.fill(ell(x + lx * 5 - 4, y + ly * 6 - 6, 4.4, 5.4));
      ctx.fill(ell(x + lx * 5 + 4, y + ly * 6 + 7, 2.2, 2.6));
      if (o.tear) {
        ctx.fillStyle = `rgba(190,220,255,${0.75 * o.tear})`;
        ctx.fill(ell(x, y + 18 * eo, 17, 7 + Math.sin(t * 5) * 1.5));
      }
      ctx.restore();
    }
    if (o.tear && o.tear > 0.5) {
      const f = (t * 0.5 + (s > 0 ? 0.4 : 0)) % 1;
      ctx.save();
      ctx.globalAlpha = clamp((1 - f) * 3);
      const d = new Path2D();
      const tx = x + s * 6;
      const ty = y + 20 + f * f * 60;
      d.moveTo(tx, ty - 9);
      d.quadraticCurveTo(tx + 6, ty + 1, tx, ty + 5);
      d.quadraticCurveTo(tx - 6, ty + 1, tx, ty - 9);
      ctx.fillStyle = 'rgba(200,226,255,.95)';
      ctx.fill(d);
      ctx.restore();
    }
  }
  const mt = -64 - br;
  if (o.smile) ink(ctx, [[-9, mt - 2], [0, mt + 4], [9, mt - 2]], 4, '#e8deff');
  else ink(ctx, [[-7, mt + 3], [0, mt - 1], [7, mt + 3]], 3.6, '#cbbcf5');
  // atkı
  const sc = o.scarf ?? 0;
  if (sc > 0) {
    ctx.save();
    ctx.globalAlpha *= sc;
    ribbon(ctx, [44, -34], {
      len: 96, ang: 0.95, w: 30, amp: 9, t, speed: 3, droop: 10, base: '#ec4258', shade: '#a32049', light: '#ff8583', line: '#2b1236', lw: 3, n: 8,
    });
    const wrap = blob([[-72, -58], [-30, -46], [30, -46], [72, -58], [80, -40], [68, -20], [30, -8], [-30, -8], [-68, -20], [-80, -40]]);
    cel(ctx, wrap, '#ec4258', '#2b1236', 4);
    edge(ctx, wrap, 8, -10, '#a32049');
    ink(ctx, [[-74, -40], [0, -24], [74, -40]], 3, '#2b1236');
    edge(ctx, wrap, -4, 3, 'rgba(255,220,210,.85)');
    ctx.restore();
  }
  // kucakladığı yıldız ve kollar
  const ar = o.arms ?? 0;
  if (o.hug) {
    glow(ctx, 0, -22, 90, [255, 224, 150], 0.55);
    const sp = star(0, -22, 28, 14, 5, -Math.PI / 2 + Math.sin(t) * 0.08);
    ctx.lineJoin = 'round';
    cel(ctx, sp, '#ffeaa2', '#c4662c', 4);
  }
  for (const s of [-1, 1]) {
    const a = limb([s * 62, -40], [lerp(s * 22, s * 112, ar), lerp(-14, -74, ar)], 14, 11);
    cel(ctx, a, '#23164f', '#0b0522', 6);
    ctx.fillStyle = '#23164f';
    ctx.fill(a);
    edge(ctx, a, -3, 4, 'rgba(196,176,255,.6)');
  }
  ctx.restore();
}
