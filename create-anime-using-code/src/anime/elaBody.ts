/** Ela — tüm vücut: arkadan (oturan, ayakta, kolları havada) ve yandan eklemli iskelet. */
import {
  type Ctx,
  type Light,
  type Pt,
  TAU,
  blob,
  cel,
  clamp,
  css,
  edge,
  ell,
  ink,
  lerp,
  limb,
  mulc,
  rgb,
  ribbon,
  spline,
} from './core';
import { type Pal, palette } from './ela';

/* ════════════ ARKADAN ════════════ */
export interface ElaBack {
  x: number;
  y: number;
  s: number;
  t: number;
  light: Light;
  wind?: number;
  pose?: 'sit' | 'stand' | 'raise';
  lift?: number;
  tilt?: number;
  scarf?: boolean;
  /** kolların kalkma miktarı (raise) */
  arms?: number;
  /** omzun arkasındakiler (Simit) */
  behind?: (c: Ctx) => void;
}

export function drawElaBack(ctx: Ctx, o: ElaBack) {
  const p = palette(o.light);
  const t = o.t;
  const wind = o.wind ?? 0.3;
  const lift = o.lift ?? 0;
  const side = o.light.side;
  const pose = o.pose ?? 'sit';
  const LW = 4;
  const sit = pose === 'sit';
  const wx = wind * (16 + 8 * Math.sin(t * 3));

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.s, o.s);

  o.behind?.(ctx);
  /* bacaklar */
  if (!sit) {
    for (const s of [-1, 1]) {
      const leg = limb([s * 62, 640], [s * 58, 960], 40, 28);
      cel(ctx, leg, p.c.tights, p.line, LW);
      edge(ctx, leg, -side * 8, 0, p.d.tights);
      const boot = blob([
        [s * 60 - 38, 918],
        [s * 60 + 38, 918],
        [s * 60 + 40, 980],
        [s * 60 + 46, 1042],
        [s * 60, 1054],
        [s * 60 - 46, 1042],
        [s * 60 - 40, 980],
      ]);
      cel(ctx, boot, p.c.boot, p.line, LW);
      edge(ctx, boot, side * 12, -12, p.d.boot);
      edge(ctx, boot, -side * 5, 0, p.rim);
      ink(ctx, [[s * 60 - 42, 1024], [s * 60, 1034], [s * 60 + 42, 1024]], 3, p.line);
    }
  }

  /* palto */
  const coat = new Path2D();
  const by = sit ? 604 : 664;
  const bw = sit ? 240 : 208;
  coat.moveTo(-62, 200);
  coat.bezierCurveTo(-120, 206, -164, 228, -178, 292);
  coat.bezierCurveTo(-196, 390, sit ? -214 : -204, 500, -bw + wx * 0.6, by);
  if (sit) coat.quadraticCurveTo(0, by + 54, bw + wx * 0.6, by);
  else {
    coat.quadraticCurveTo(-120 + wx, by + 26, -40 + wx, by + 8);
    coat.quadraticCurveTo(40 + wx, by - 6, 110 + wx, by + 16);
    coat.quadraticCurveTo(170 + wx, by + 20, bw + wx, by - 4);
  }
  coat.bezierCurveTo(sit ? 214 : 204, 500, 196, 390, 178, 292);
  coat.bezierCurveTo(164, 228, 120, 206, 62, 200);
  coat.quadraticCurveTo(0, 236, -62, 200);
  coat.closePath();
  cel(ctx, coat, p.c.coat, p.line, LW);
  edge(ctx, coat, side * 40, -10, p.d.coat);
  ctx.save();
  ctx.clip(coat);
  ink(ctx, [[0, 300], [wx * 0.2, 460], [wx * 0.5, 700]], 4, p.line);
  // kemer
  const belt = limb([-60, 470], [60, 470], 13, 13);
  cel(ctx, belt, p.c.coat, p.line, LW * 0.8);
  for (const s of [-1, 1]) {
    ctx.fillStyle = p.c.wood;
    ctx.fill(ell(s * 50, 470, 7, 7));
    ink(ctx, [[s * 96, 520], [s * 120 + wx * 0.3, 590], [s * 134 + wx * 0.6, 680]], 5, p.d.coat);
  }
  ctx.restore();
  edge(ctx, coat, -side * 6, 3, p.rim);

  /* kollar */
  const k = pose === 'raise' ? clamp(o.arms ?? 1) : 0;
  for (const s of [-1, 1]) {
    const sh: Pt = [s * 146, 268];
    const el: Pt = sit
      ? [s * 212, 420]
      : [lerp(s * 196, s * 246, k), lerp(420, 128, k)];
    const wr: Pt = sit
      ? [s * 236, 566]
      : [lerp(s * 200, s * 196, k), lerp(560, -66, k)];
    // el
    if (k > 0.5) {
      const hx = wr[0] - s * 8;
      const hy = wr[1] - 40;
      for (let i = 0; i < 4; i++) {
        const f = limb([hx + (i - 1.5) * 13, hy], [hx + (i - 1.5) * 19 - s * 8, hy - 40 + Math.abs(i - 1.5) * 6], 9, 7);
        cel(ctx, f, p.c.skin, p.line, LW * 1.6);
        ctx.fill(f);
      }
      const palm = ell(hx, hy + 8, 29, 27);
      cel(ctx, palm, p.c.skin, p.line, LW);
      edge(ctx, palm, 0, -9, p.d.skin);
    } else {
      const hand = sit ? ell(wr[0] + s * 8, wr[1] + 32, 30, 20, s * 0.3) : ell(wr[0], wr[1] + 30, 21, 28);
      cel(ctx, hand, p.c.skin, p.line, LW);
      edge(ctx, hand, side * 5, -7, p.d.skin);
    }
    const arm = new Path2D();
    limb(sh, el, 50, 42, arm);
    limb(el, wr, 42, 37, arm);
    cel(ctx, arm, p.c.coat, p.line, LW * 2);
    ctx.fillStyle = p.c.coat;
    ctx.fill(arm);
    ctx.save();
    ctx.clip(arm);
    const inn = new Path2D();
    const off = side * -20;
    limb([sh[0] + off, sh[1] + 6], [el[0] + off, el[1] + 6], 46, 36, inn);
    limb([el[0] + off, el[1] + 6], [wr[0] + off, wr[1] + 6], 36, 32, inn);
    if (s === -side) {
      ctx.fillStyle = p.d.coat;
      ctx.fill(inn);
    }
    ink(ctx, [[el[0] - 30, el[1] - 4], [el[0], el[1] + 8], [el[0] + 26, el[1] - 2]], 4, p.d.coat);
    ctx.restore();
    if (s === side) {
      const a = limb(sh, el, 50, 42);
      const b = limb(el, wr, 42, 37);
      edge(ctx, a, -side * 5, 2, p.rim);
      edge(ctx, b, -side * 5, 2, p.rim);
    }
    const an = Math.atan2(wr[1] - el[1], wr[0] - el[0]) + Math.PI / 2;
    ink(ctx, [[wr[0] - Math.cos(an) * 38, wr[1] - Math.sin(an) * 38], [wr[0], wr[1]], [wr[0] + Math.cos(an) * 38, wr[1] + Math.sin(an) * 38]], 4, p.line);
  }

  /* kapüşon */
  const hood = blob([
    [-108, 176],
    [-156, 232],
    [-134, 306],
    [-62, 356],
    [0, 368],
    [62, 356],
    [134, 306],
    [156, 232],
    [108, 176],
    [0, 206],
  ]);
  cel(ctx, hood, p.c.coat, p.line, LW);
  edge(ctx, hood, side * 22, -26, p.d.coat);
  ink(ctx, [[0, 230], [4, 300], [0, 362]], 3.4, p.line);
  ink(ctx, [[-96, 214], [-60, 258], [0, 272], [60, 258], [96, 214]], (u) => 10 * Math.sin(Math.PI * u), p.d.coat);
  edge(ctx, hood, -side * 5, 3, p.rim);

  /* atkı */
  if (o.scarf !== false) {
    const dir = wind >= 0 ? 1 : -1;
    const a = lerp(1.1, -0.18, clamp(Math.abs(wind) * 1.25));
    ribbon(ctx, [dir * 40, 196], {
      len: 330 + Math.abs(wind) * 190,
      ang: dir > 0 ? a : Math.PI - a,
      w: 66,
      amp: 18 + Math.abs(wind) * 34,
      t,
      speed: 3.6 + Math.abs(wind) * 5,
      droop: 50 * (1 - clamp(Math.abs(wind))),
      base: p.c.scarf,
      shade: p.d.scarf,
      light: p.scarfH,
      line: p.line,
      lw: LW,
    });
    const wrap = blob([
      [-112, 124],
      [-126, 168],
      [-104, 212],
      [-40, 236],
      [40, 236],
      [104, 212],
      [126, 168],
      [112, 124],
      [0, 116],
    ]);
    cel(ctx, wrap, p.c.scarf, p.line, LW);
    edge(ctx, wrap, side * 14, -16, p.d.scarf);
    ink(ctx, [[-118, 170], [-40, 206], [50, 204], [116, 168]], 3.4, p.line);
    edge(ctx, wrap, -side * 5, 3, p.rim);
  } else {
    const neck = ell(0, 160, 46, 60);
    cel(ctx, neck, p.d.skin, p.line, LW);
  }

  /* saç */
  ctx.save();
  ctx.translate(0, 150);
  ctx.rotate(o.tilt ?? 0);
  if (!sit) ctx.scale(0.88, 0.88);
  ctx.translate(0, -150);
  const wv = (i: number, q: number): Pt => {
    const g = wind * (0.72 + 0.28 * Math.sin(t * 3.4 + i * 0.75)) + 0.1 * Math.sin(t * 1.5 + i * 0.6);
    const l = lift * (0.75 + 0.25 * Math.sin(t * 7 + i * 1.3));
    return [g * q, -Math.abs(g) * q * 0.2 - l * q * 1.3];
  };
  const raw: Pt[] = [
    [178, 92],
    [164, 146],
    [140, 122],
    [118, 160],
    [92, 128],
    [66, 166],
    [36, 130],
    [6, 170],
    [-24, 130],
    [-54, 166],
    [-82, 128],
    [-110, 160],
    [-136, 122],
    [-162, 146],
    [-178, 92],
  ];
  const tips = raw.map(([x, y], i): Pt => {
    const [dx, dy] = wv(i, i % 2 ? 42 : 20);
    return [x + dx, y + dy];
  });
  const hair = new Path2D();
  hair.moveTo(tips[0][0], tips[0][1]);
  for (let i = 1; i < tips.length; i++) {
    const a = tips[i - 1];
    const b = tips[i];
    hair.quadraticCurveTo((a[0] + b[0]) / 2 + 4 + wind * 8, (a[1] + b[1]) / 2 + 4, b[0], b[1]);
  }
  const [ex] = wv(2, 14);
  spline(
    hair,
    [
      tips[14],
      [-195 + ex * 0.6, 26],
      [-190, -44],
      [-176, -110],
      [-138, -178],
      [-72, -219],
      [4, -230],
      [80, -217],
      [142, -176],
      [178, -108],
      [192, -42],
      [195 + ex * 0.6, 26],
      tips[0],
    ],
    false,
    false,
  );
  hair.closePath();
  const g = ctx.createLinearGradient(0, -160, 0, 150);
  g.addColorStop(0, p.c.hair);
  g.addColorStop(1, p.d.hair);
  cel(ctx, hair, g, p.line, LW);
  ctx.save();
  ctx.clip(hair);
  // parlama
  ctx.fillStyle = p.hairH;
  ctx.globalAlpha = 0.5;
  const yc = (x: number) => -86 + 0.0016 * x * x;
  for (const [hx, hw, h1, h2] of [
    [-162, 22, 14, 16], [-132, 34, 22, 34], [-92, 24, 18, 22], [-62, 44, 28, 48], [-12, 26, 20, 26],
    [20, 44, 28, 50], [70, 24, 18, 22], [100, 34, 22, 34], [140, 22, 14, 16],
  ]) {
    const x0 = hx;
    const x1 = hx + hw;
    const m = (x0 + x1) / 2;
    const q = new Path2D();
    q.moveTo(x0, yc(x0) - h1 * 0.4);
    q.quadraticCurveTo(m, yc(m) - h1 * 0.8, x1, yc(x1) - h1 * 0.4);
    q.quadraticCurveTo(x1, yc(x1) + h2 * 0.25, m + m * 0.05, yc(m) + h2);
    q.quadraticCurveTo(x0, yc(x0) + h2 * 0.25, x0, yc(x0) - h1 * 0.4);
    ctx.fill(q);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  const crown: Pt = [6, -176];
  for (const i of [2, 4, 6, 8, 10, 12]) {
    const v = tips[i];
    const at = (u: number): Pt => [
      lerp(crown[0], v[0], u) + (v[0] - crown[0]) * 0.34 * Math.sin(Math.PI * u),
      lerp(crown[1], v[1], u),
    ];
    const s0 = 0.5 + 0.12 * Math.sin(i * 2.1);
    ink(ctx, [at(s0), at(lerp(s0, 1, 0.5)), v], (u) => 0.6 + 3.4 * u, p.line);
  }
  ink(ctx, [[-34, -160], [-8, -182], [22, -176], [28, -156]], 2.8, p.line);
  edge(ctx, hair, -side * 7, 5, p.rim);
  // tutam
  const ah = Math.sin(t * 3) * 6 + wind * 26;
  ink(ctx, [[4, -222], [10 + ah * 0.3, -250 - lift * 14], [34 + ah, -266 - lift * 22], [56 + ah * 1.5, -252 - lift * 30]], (u) => 12 * (1 - u) ** 0.8 + 0.6, p.c.hair);
  ink(ctx, [[-3, -221], [4 + ah * 0.3, -254 - lift * 14], [32 + ah, -272 - lift * 22], [57 + ah * 1.5, -253 - lift * 30]], 2.8, p.line);
  ctx.restore();
  ctx.restore();
}

/* ════════════ YANDAN ════════════ */
export interface Pose {
  torso: number;
  head: number;
  /** yakın / uzak bacak: uyluk, baldır (0 = aşağı, + = ileri) */
  thN: number;
  shN: number;
  thF: number;
  shF: number;
  arN: number;
  foN: number;
  arF: number;
  foF: number;
  /** yerden yükseklik */
  air: number;
}
const D = Math.PI / 180;

/** Koşu döngüsü: faz 0..1 */
export function runPose(ph: number, power = 1): Pose {
  const leg = (f: number) => {
    const a = f * TAU;
    const th = (12 + 47 * Math.sin(a) * power) * D;
    const flex = (18 + 88 * Math.max(0, Math.cos(a - 0.15)) ** 1.1 * power) * D;
    return [th, th - flex] as const;
  };
  const [thN, shN] = leg(ph);
  const [thF, shF] = leg(ph + 0.5);
  const s = Math.sin(ph * TAU);
  return {
    torso: (17 + 2 * Math.sin(ph * TAU * 2)) * D,
    head: -4 * D,
    thN,
    shN,
    thF,
    shF,
    arN: (-52 * s - 14) * D,
    foN: (-52 * s + 72) * D,
    arF: (52 * s - 14) * D,
    foF: (52 * s + 72) * D,
    air: 16 * Math.max(0, Math.cos(ph * TAU * 2 + 0.6)) ** 0.8,
  };
}
export const LEAP: Pose = {
  torso: 24 * D, head: -14 * D, thN: 78 * D, shN: 30 * D, thF: -48 * D, shF: -92 * D,
  arN: -108 * D, foN: -76 * D, arF: 116 * D, foF: 134 * D, air: 0,
};
export const FALL: Pose = {
  torso: 8 * D, head: 6 * D, thN: 48 * D, shN: -26 * D, thF: 18 * D, shF: -52 * D,
  arN: -128 * D, foN: -150 * D, arF: 128 * D, foF: 152 * D, air: 0,
};
export const KNEEL: Pose = {
  torso: 14 * D, head: 13 * D, thN: 4 * D, shN: -88 * D, thF: 84 * D, shF: 2 * D,
  arN: 46 * D, foN: 74 * D, arF: 50 * D, foF: 86 * D, air: 0,
};
export const STAND: Pose = {
  torso: 1 * D, head: 0, thN: 2 * D, shN: -3 * D, thF: 6 * D, shF: 2 * D,
  arN: -4 * D, foN: 8 * D, arF: 4 * D, foF: 16 * D, air: 0,
};
export const mixPose = (a: Pose, b: Pose, k: number): Pose => {
  const o = {} as Pose;
  (Object.keys(a) as (keyof Pose)[]).forEach((q) => (o[q] = lerp(a[q], b[q], k)));
  return o;
};

export interface ElaSide {
  x: number;
  /** zemin */
  y: number;
  s: number;
  t: number;
  light: Light;
  pose: Pose;
  wind?: number;
  flip?: boolean;
  scarf?: boolean;
  mouth?: number;
  shut?: boolean;
  smile?: boolean;
  sil?: string;
  hood?: (c: Ctx) => void;
}

const dirv = (a: number, l: number): Pt => [Math.sin(a) * l, Math.cos(a) * l];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];

/** Eklem noktaları: elin ve kalçanın yerini sahneler de kullanır */
export function solveSide(o: Pick<ElaSide, 'x' | 'y' | 's' | 'pose' | 'flip'>) {
  const q = o.pose;
  const H0: Pt = [0, 0];
  const kN = add(H0, dirv(q.thN, 98));
  const aN = add(kN, dirv(q.shN, 96));
  const kF = add(H0, dirv(q.thF, 98));
  const aF = add(kF, dirv(q.shF, 96));
  const low = Math.max(kN[1] + 17, aN[1] + 20, kF[1] + 17, aF[1] + 20);
  const N: Pt = [Math.sin(q.torso) * 122, -Math.cos(q.torso) * 122];
  const Sh: Pt = [N[0] * 0.87, N[1] * 0.87];
  const eN = add(Sh, dirv(q.arN, 60));
  const wN = add(eN, dirv(q.foN, 56));
  const eF = add(Sh, dirv(q.arF, 60));
  const wF = add(eF, dirv(q.foF, 56));
  const m = o.flip ? -1 : 1;
  const world = (p: Pt): Pt => [o.x + p[0] * o.s * m, o.y + (p[1] - low - q.air) * o.s];
  return { kN, aN, kF, aF, N, Sh, eN, wN, eF, wF, low, world };
}

export function drawElaSide(ctx: Ctx, o: ElaSide) {
  const p = palette(o.light);
  const q = o.pose;
  const J = solveSide(o);
  const side = o.light.side * (o.flip ? -1 : 1);
  const wind = o.wind ?? -0.6;
  const t = o.t;
  const LW = 3;
  if (o.sil) {
    (Object.keys(p.c) as (keyof Pal['c'])[]).forEach((k) => {
      p.c[k] = o.sil!;
      p.d[k] = o.sil!;
    });
    p.line = o.sil;
    p.rim = 'rgba(0,0,0,0)';
    p.hairH = o.sil;
    p.scarfH = o.sil;
    p.skinLine = o.sil;
    p.eyeWhite = o.sil;
  }
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.flip ? -o.s : o.s, o.s);
  ctx.translate(0, -J.low - q.air);

  const leg = (k: Pt, a: Pt, sh: number, far: boolean) => {
    const c = far ? p.d.tights : p.c.tights;
    const L = new Path2D();
    limb([0, 0], k, 26, 18, L);
    limb(k, a, 18, 12, L);
    cel(ctx, L, c, p.line, LW * 2);
    ctx.fillStyle = c;
    ctx.fill(L);
    // çizme
    const fa = clamp(sh * 0.75, -1.2, 0.5);
    const f = (u: number, v: number): Pt => [
      a[0] + Math.cos(fa) * u + Math.sin(fa) * v,
      a[1] - Math.sin(fa) * u + Math.cos(fa) * v,
    ];
    const B = new Path2D();
    const up = dirv(sh, -34);
    limb(add(a, up), a, 17, 16, B);
    const foot = blob([f(-16, -10), f(8, -14), f(30, -2), f(44, 8), f(42, 20), f(10, 21), f(-15, 20), f(-19, 6)]);
    B.addPath(foot);
    const bc = far ? p.d.boot : p.c.boot;
    cel(ctx, B, bc, p.line, LW * 2);
    ctx.fillStyle = bc;
    ctx.fill(B);
    ink(ctx, [f(-17, 14), f(10, 16), f(42, 14)], 3, p.line);
    if (!far) edge(ctx, foot, -side * 4, 4, p.rim);
  };
  const arm = (e: Pt, w: Pt, far: boolean) => {
    const c = far ? p.d.coat : p.c.coat;
    const hd = add(w, [(w[0] - e[0]) * 0.22, (w[1] - e[1]) * 0.22]);
    const hand = ell(hd[0], hd[1], 12, 12);
    cel(ctx, hand, far ? p.d.skin : p.c.skin, p.line, LW);
    const A = new Path2D();
    limb(J.Sh, e, 22, 18, A);
    limb(e, w, 18, 16, A);
    cel(ctx, A, c, p.line, LW * 2);
    ctx.fillStyle = c;
    ctx.fill(A);
    if (!far) {
      edge(ctx, limb(e, w, 18, 16), side * 7, -7, p.d.coat);
      edge(ctx, limb(e, w, 18, 16), -side * 3, 2, p.rim);
    }
  };

  /* uzak kol + bacaklar */
  arm(J.eF, J.wF, true);
  leg(J.kF, J.aF, q.shF, true);
  leg(J.kN, J.aN, q.shN, false);

  /* gövde */
  const ca = Math.cos(q.torso);
  const sa = Math.sin(q.torso);
  const T = (u: number, v: number): Pt => [sa * 122 * u + ca * v, -ca * 122 * u + sa * v];
  const fw = Math.max(Math.sin(q.thN), Math.sin(q.thF), 0);
  const bk = Math.max(-Math.sin(q.thN), -Math.sin(q.thF), 0);
  const fl = Math.sin(t * 11) * 5 * Math.abs(wind);

  /* kapüşon + içindeki */
  ctx.save();
  const hc = T(0.86, -34);
  ctx.translate(hc[0], hc[1]);
  ctx.rotate(q.torso);
  o.hood?.(ctx);
  const hood = blob([
    [30, -22],
    [4, -30],
    [-28, -24],
    [-40, 2],
    [-28, 34],
    [6, 44],
    [34, 30],
  ]);
  cel(ctx, hood, p.c.coat, p.line, LW);
  edge(ctx, hood, side * 9, -9, p.d.coat);
  edge(ctx, hood, -side * 3, 2, p.rim);
  ctx.restore();

  const coat = new Path2D();
  spline(coat, [
    T(1.02, 14),
    T(0.8, 30),
    T(0.45, 32),
    T(0.08, 34),
    [T(-0.28, 0)[0] + 40 + fw * 40, T(-0.28, 0)[1] + 6 - fw * 22],
    [T(-0.46, 0)[0] + 42 + fw * 46, T(-0.46, 0)[1] + 4 - fw * 34],
    [T(-0.52, 0)[0] - 4, T(-0.52, 0)[1] + 4 + fl],
    [T(-0.46, 0)[0] - 50 - bk * 40 + wind * 22, T(-0.46, 0)[1] - bk * 12 + wind * 12 - fl],
    T(0.0, -37),
    T(0.45, -32),
    T(0.82, -28),
    T(1.02, -12),
  ], true);
  cel(ctx, coat, p.c.coat, p.line, LW);
  edge(ctx, coat, side * 17, -8, p.d.coat);
  edge(ctx, coat, -side * 4, 2, p.rim);
  ink(ctx, [T(0.95, 16), T(0.5, 23), T(0.05, 26), T(-0.3, 34 + fw * 24)], 2.4, p.line);
  for (const u of [0.62, 0.34, 0.06]) {
    const b = T(u, 23);
    ctx.fillStyle = p.c.wood;
    ctx.fill(ell(b[0], b[1], 7.5, 3.6, q.torso));
  }

  /* baş */
  const nk = T(1.0, 3);
  if (o.scarf !== false)
    ribbon(ctx, [nk[0] - 16, nk[1] - 2], {
      len: 150 + Math.abs(wind) * 60,
      ang: Math.PI + lerp(-1.1, 0.12, clamp(Math.abs(wind) * 1.2)),
      w: 27,
      amp: 10 + 14 * Math.abs(wind),
      t,
      speed: 5 + 7 * Math.abs(wind),
      base: p.c.scarf,
      shade: p.d.scarf,
      light: p.scarfH,
      line: p.line,
      lw: LW * 0.9,
      n: 10,
    });
  ctx.save();
  ctx.translate(nk[0], nk[1]);
  ctx.rotate(q.torso * 0.35 + q.head);
  ctx.translate(2, -50);
  ctx.scale(0.345, 0.345);
  headSide(ctx, p, o, wind, side);
  ctx.restore();

  /* atkı sargısı */
  if (o.scarf !== false) {
    ctx.save();
    ctx.translate(nk[0], nk[1]);
    ctx.rotate(q.torso * 0.7 + 0.06);
    const w = blob([
      [-30, -14],
      [0, -9],
      [31, -12],
      [37, 2],
      [30, 16],
      [0, 21],
      [-30, 15],
      [-37, 1],
    ]);
    cel(ctx, w, p.c.scarf, p.line, LW);
    edge(ctx, w, side * 5, -7, p.d.scarf);
    ink(ctx, [[-33, 3], [0, 9], [33, 2]], 2.4, p.line);
    edge(ctx, w, -side * 3, 2, p.rim);
    ctx.restore();
  }
  arm(J.eN, J.wN, false);
  ctx.restore();
}

/** Profil baş (sağa bakar) — 365 birimlik baş ölçüsünde */
function headSide(ctx: Ctx, p: Pal, o: ElaSide, wind: number, side: number) {
  const t = o.t;
  const LW = 9.5;
  const wv = (i: number, k: number): Pt => {
    const g = wind * (0.75 + 0.25 * Math.sin(t * 9 + i * 0.9)) + 0.06 * Math.sin(t * 2 + i);
    return [g * k, -Math.abs(g) * k * 0.34];
  };
  // arka saç
  const tips: Pt[] = (
    [
      [16, 128, 20],
      [-6, 150, 60],
      [-40, 122, 34],
      [-66, 164, 92],
      [-104, 122, 44],
      [-134, 158, 110],
      [-164, 100, 54],
      [-196, 116, 122],
      [-198, 46, 50],
    ] as [number, number, number][]
  ).map(([x, y, k], i) => {
    const [dx, dy] = wv(i, k);
    return [x + dx, y + dy];
  });
  const back = new Path2D();
  back.moveTo(30, -60);
  back.lineTo(tips[0][0], tips[0][1]);
  for (let i = 1; i < tips.length; i++) {
    const a = tips[i - 1];
    const b = tips[i];
    back.quadraticCurveTo((a[0] + b[0]) / 2 + wind * 6, (a[1] + b[1]) / 2 + 10, b[0], b[1]);
  }
  spline(back, [tips[8], [-200, -34], [-182, -116], [-130, -186], [-56, -224], [22, -228], [96, -200], [142, -150]], false, false);
  back.closePath();
  cel(ctx, back, p.d.hair, p.line, LW);
  edge(ctx, back, -side * 13, 9, p.rim);
  // yüz
  const face = blob([
    [50, -160],
    [108, -100],
    [130, -50],
    [129, -10],
    [124, 14],
    [136, 42],
    [151, 62],
    [136, 73],
    [131, 84],
    [136, 95],
    [128, 104],
    [131, 114],
    [122, 126],
    [116, 146],
    [88, 157],
    [36, 142],
    [-12, 112],
    [-34, 50],
    [-30, -70],
  ]);
  cel(ctx, face, p.c.skin, p.line, LW * 0.8);
  edge(ctx, face, side * -12, -12, p.d.skin);
  ctx.save();
  ctx.clip(face);
  ctx.fillStyle = p.d.skin;
  ctx.fill(ell(30, -40, 124, 74));
  ctx.fillStyle = css(p.blush, 0.3);
  ctx.fill(ell(66, 84, 26, 15));
  ctx.restore();
  // göz
  if (o.shut) {
    if (o.smile) ink(ctx, [[58, 44], [82, 22], [112, 42]], 11, p.line);
    else ink(ctx, [[58, 34], [84, 52], [114, 38]], 11, p.line);
  } else {
    const w = blob([
      [62, 22],
      [84, -4],
      [110, 0],
      [117, 30],
      [109, 62],
      [84, 68],
      [66, 50],
    ]);
    ctx.fillStyle = p.eyeWhite;
    ctx.fill(w);
    ctx.save();
    ctx.clip(w);
    const g = ctx.createLinearGradient(0, -4, 0, 68);
    const m = (h: string) => (o.sil ? o.sil : css(mulc(rgb(h), [(p.L.amb[0] + 1) / 2, (p.L.amb[1] + 1) / 2, (p.L.amb[2] + 1) / 2])));
    g.addColorStop(0, m('#1c1444'));
    g.addColorStop(0.45, m('#4b349a'));
    g.addColorStop(0.75, m('#d06a8e'));
    g.addColorStop(1, m('#ffc98c'));
    ctx.fillStyle = g;
    ctx.fill(ell(99, 33, 16, 34));
    ctx.fillStyle = m('#120a30');
    ctx.fill(ell(102, 32, 6.5, 15));
    if (!o.sil) {
      ctx.fillStyle = '#fff';
      ctx.fill(ell(95, 17, 6, 9));
    }
    ctx.restore();
    ink(ctx, [[52, 26], [70, 0], [96, -10], [122, 4]], (u) => 4 + 13 * Math.sin(Math.PI * (0.1 + u * 0.8)), p.line);
    ink(ctx, [[84, 70], [104, 66], [114, 52]], 5, p.line);
  }
  // ağız
  const mo = o.mouth ?? 0;
  if (mo > 0.1) cel(ctx, blob([[129, 98], [100, 100], [96, 108 + mo * 10], [112, 114 + mo * 14], [127, 110 + mo * 8]]), css(mulc(rgb('#84263f'), p.L.amb)), p.line, 5);
  else ink(ctx, o.smile ? [[128, 101], [112, 106], [98, 98]] : [[128, 102], [112, 104], [102, 104]], 6, p.line);
  // ön saç
  const fr: Pt[] = (
    [
      [158, -84, 8],
      [152, 14, 26],
      [128, -52, 6],
      [112, 26, 26],
      [92, -48, 6],
      [70, 26, 24],
      [48, -40, 6],
      [40, 128, 40],
      [2, -6, 10],
      [-14, 60, 26],
      [-40, -40, 0],
    ] as [number, number, number][]
  ).map(([x, y, k], i) => {
    const [dx, dy] = wv(i, k);
    return [x + dx, y + dy];
  });
  const f = new Path2D();
  const fl = new Path2D();
  for (const z of [f, fl]) {
    z.moveTo(fr[0][0], fr[0][1]);
    for (let i = 1; i < fr.length; i++) {
      const a = fr[i - 1];
      const b = fr[i];
      z.quadraticCurveTo((a[0] + b[0]) / 2 + 9, (a[1] + b[1]) / 2 + 4, b[0], b[1]);
    }
  }
  spline(f, [fr[10], [-120, -120], [-80, -200], [10, -229], [94, -206], [146, -152], fr[0]], false, false);
  f.closePath();
  cel(ctx, f, p.c.hair);
  ctx.save();
  ctx.clip(f);
  const g = ctx.createLinearGradient(0, -60, 0, 110);
  g.addColorStop(0, css([29, 20, 54], 0));
  g.addColorStop(1, css([29, 20, 54], o.sil ? 0 : 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(-240, -80, 480, 260);
  ctx.restore();
  // parlama
  if (!o.sil) {
    ctx.fillStyle = p.hairH;
    ctx.globalAlpha = 0.6;
    for (const [hx, hw, y, h] of [
      [-96, 34, -120, 46], [-52, 28, -134, 30], [-16, 44, -140, 54], [38, 26, -134, 32], [72, 36, -122, 40], [116, 22, -104, 24],
    ]) {
      const z = new Path2D();
      z.moveTo(hx, y);
      z.quadraticCurveTo(hx + hw / 2, y - 14, hx + hw, y + 2);
      z.quadraticCurveTo(hx + hw, y + h * 0.4, hx + hw / 2 + 4, y + h);
      z.quadraticCurveTo(hx, y + h * 0.4, hx, y);
      ctx.fill(z);
    }
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = p.line;
  ctx.lineWidth = LW * 0.8;
  ctx.lineJoin = 'round';
  ctx.stroke(fl);
  ink(ctx, [[74, -44], [102, -52], [126, -40]], 9, p.line);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-260, -300, 520, 210);
  ctx.clip();
  edge(ctx, f, -side * 13, 9, p.rim);
  ctx.restore();
  // tutam
  const ah = wind * 50 + Math.sin(t * 10) * 6;
  ink(ctx, [[4, -222], [-4 + ah * 0.4, -256], [-10 + ah * 1.1, -272], [-20 + ah * 1.8, -262]], (u) => 20 * (1 - u) + 2, p.line);
}

/* ════════════ UZAKTAN KOŞU (arkadan, küçük) ════════════ */
export function drawElaFar(ctx: Ctx, x: number, y: number, s: number, ph: number, light: Light, wind = -0.5, t = 0) {
  const p = palette(light);
  const a = ph * TAU;
  ctx.save();
  ctx.translate(x, y - Math.abs(Math.sin(a)) * 9 * s);
  ctx.scale(s, s);
  for (const k of [-1, 1]) {
    const up = Math.max(0, Math.sin(a) * k);
    const L = new Path2D();
    limb([k * 9, -62], [k * 10, -34 + up * 4], 9, 7, L);
    limb([k * 10, -34 + up * 4], [k * 9, -4 - up * 26], 7, 6, L);
    ctx.fillStyle = p.d.tights;
    ctx.fill(L);
    ctx.fillStyle = p.c.boot;
    ctx.fill(ell(k * 9, -3 - up * 26, 8, 7 + up * 3));
  }
  for (const k of [-1, 1]) {
    const sw = Math.sin(a) * k;
    const A = new Path2D();
    limb([k * 24, -112], [k * 38, -92 - sw * 8], 9, 7, A);
    limb([k * 38, -92 - sw * 8], [k * 30, -78 - sw * 22], 7, 6, A);
    cel(ctx, A, p.d.coat, p.line, 1.6);
  }
  const c = blob([[-20, -126], [-30, -96], [-34, -58], [0, -52], [34, -58], [30, -96], [20, -126]]);
  cel(ctx, c, p.c.coat, p.line, 2);
  edge(ctx, c, light.side * 9, -3, p.d.coat);
  edge(ctx, c, -light.side * 2.5, 0, p.rim);
  ribbon(ctx, [0, -124], {
    len: 74, ang: Math.PI * (wind < 0 ? 0.86 : 0.14), w: 12, amp: 9, t, speed: 11, base: p.c.scarf, shade: p.d.scarf, line: p.line, lw: 1.2, n: 8, fringe: false,
  });
  const h = blob([[-30, -128], [-34, -156], [-24, -184], [0, -194], [24, -184], [34, -156], [30, -128], [12, -122], [0, -128], [-12, -122]]);
  cel(ctx, h, p.c.hair, p.line, 2);
  edge(ctx, h, -light.side * 3, 2, p.rim);
  ctx.restore();
}
