/** Ela — yakın plan iskeleti. Baş 2.5B döner; göz, kaş, ağız, saç ve atkı parametriktir. */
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
  glow,
  ink,
  limb,
  lerp,
  mixc,
  mulc,
  poly,
  rgb,
  ribbon,
  spline,
  star,
} from './core';

/* ───────────── palet ───────────── */
const MAT = {
  skin: ['#ffe3d2', '#e39a94'],
  hair: ['#40305e', '#271c42'],
  coat: ['#f8b73a', '#c06f36'],
  scarf: ['#e8384e', '#9a1d44'],
  tights: ['#3b3766', '#211d42'],
  boot: ['#8a5238', '#50302e'],
  wood: ['#8b5a3a', '#55332a'],
  white: ['#fffaf5', '#d9cbe0'],
} as const;
type Mat = keyof typeof MAT;
export interface Pal {
  c: Record<Mat, string>;
  d: Record<Mat, string>;
  hairH: string;
  coatH: string;
  scarfH: string;
  line: string;
  skinLine: string;
  blush: RGB;
  eyeWhite: string;
  rim: string;
  L: Light;
}
export function palette(L: Light): Pal {
  const c = {} as Record<Mat, string>;
  const d = {} as Record<Mat, string>;
  (Object.keys(MAT) as Mat[]).forEach((k) => {
    const [a, b] = MAT[k];
    c[k] = css(mulc(rgb(a), L.amb));
    d[k] = css(mixc(mulc(rgb(b), L.amb), mulc(rgb(a), L.shd), 0.5));
  });
  return {
    c,
    d,
    hairH: css(mulc(rgb('#a987d6'), L.amb), 0.8),
    coatH: css(mulc(rgb('#ffe08a'), L.amb)),
    scarfH: css(mulc(rgb('#ff7d7c'), L.amb)),
    line: css(mulc(rgb('#2b1636'), mixc(L.amb, [1, 1, 1], 0.3))),
    skinLine: css(mulc(rgb('#a34e5c'), L.amb)),
    blush: mulc(rgb('#ff7f80'), L.amb),
    eyeWhite: css(mulc(rgb('#fdf8ff'), mixc(L.amb, [1, 1, 1], 0.45))),
    rim: css(L.rim, L.rimA),
    L,
  };
}

export type Mouth = 'flat' | 'smile' | 'sad' | 'open' | 'joy' | 'o' | 'grit' | 'wavy';
export interface Ela {
  x: number;
  y: number;
  s: number;
  t: number;
  light: Light;
  yaw?: number;
  pitch?: number;
  roll?: number;
  open?: number;
  smile?: number;
  look?: Pt;
  iris?: number;
  brow?: number;
  tilt?: number;
  mouth?: Mouth;
  mo?: number;
  blush?: number;
  tear?: number;
  wind?: number;
  lift?: number;
  scarf?: boolean;
  tail?: boolean;
  hands?: boolean;
  body?: boolean;
  /** gözde yıldız yansıması */
  refl?: number;
  /** alttan vuran yıldız ışığı */
  under?: number;
  /** büstün arkasına çizilecekler (kapüşondaki kedi gibi) */
  behind?: (c: Ctx) => void;
}

type P3 = [number, number, number];
/** Uçları sivri perçemler: her kenar hafif kavisli */
function clumps(p: Path2D, pts: Pt[], bend: (i: number) => Pt) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const [bx, by] = bend(i);
    p.quadraticCurveTo((a[0] + b[0]) / 2 + bx, (a[1] + b[1]) / 2 + by, b[0], b[1]);
  }
}

export function drawEla(ctx: Ctx, o: Ela) {
  const p = palette(o.light);
  const yaw = o.yaw ?? 0;
  const pitch = o.pitch ?? 0;
  const t = o.t;
  const wind = o.wind ?? 0.25;
  const lift = o.lift ?? 0;
  const side = o.light.side;
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const LW = 3.4;

  const S = (x: number, y: number, z = 0): Pt => [x + z * sy, y * lerp(1, cp, 0.5) - z * sp];
  const C = (x: number, y: number, z = 0): Pt => [x * lerp(1, cy, 0.55) + z * sy, y * lerp(1, cp, 0.6) - z * sp];
  const zf = (x: number, y = 0) => 98 * Math.sqrt(Math.max(0.05, 1 - (x / 172) ** 2)) - (y > 60 ? (y - 60) * 0.25 : 0);
  const F = (x: number, y: number): Pt => {
    const z = zf(x, y);
    return [x * cy + z * sy, y * lerp(1, cp, 0.7) - z * sp];
  };
  const wv = (i: number, k: number): Pt => {
    const g = wind * (0.72 + 0.28 * Math.sin(t * 3.4 + i * 0.75)) + 0.1 * Math.sin(t * 1.5 + i * 0.6);
    const l = lift * (0.75 + 0.25 * Math.sin(t * 7 + i * 1.3));
    return [g * k, -Math.abs(g) * k * 0.22 - l * k * 1.5];
  };

  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.scale(o.s, o.s);

  const headOn = () => {
    ctx.save();
    ctx.translate(0, 150);
    ctx.rotate(o.roll ?? 0);
    ctx.translate(0, -150);
  };

  /* — arka saç — */
  headOn();
  const bt: P3[] = [
    [176, 100, -20],
    [156, 154, -10],
    [138, 116, -10],
    [108, 162, -8],
    [84, 122, -8],
    [48, 158, -8],
    [18, 122, -8],
    [-16, 160, -8],
    [-48, 122, -8],
    [-78, 160, -8],
    [-104, 120, -8],
    [-132, 158, -10],
    [-150, 116, -10],
    [-166, 148, -10],
    [-178, 96, -20],
  ];
  const btp = bt.map(([x, y, z], i): Pt => {
    const [dx, dy] = wv(i + 9, i % 2 ? 40 : 20);
    const q = S(x, y, z);
    return [q[0] + dx, q[1] + dy];
  });
  const back = new Path2D();
  const [ex, ey] = wv(3, 16);
  const topB: Pt[] = [
    btp[btp.length - 1],
    [S(-195, 30, -20)[0] + ex * 0.6, S(-195, 30, -20)[1] + ey * 0.6],
    S(-190, -40, -20),
    S(-176, -108, -20),
    S(-138, -176, -16),
    S(-72, -218, -10),
    S(4, -230, -10),
    S(80, -216, -10),
    S(142, -174, -16),
    S(178, -106, -20),
    S(192, -38, -20),
    [S(194, 30, -20)[0] + ex * 0.6, S(194, 30, -20)[1] + ey * 0.6],
    btp[0],
  ];
  spline(back, topB);
  clumps(back, btp, () => [3 + wind * 8, 4]);
  back.closePath();
  const bg = ctx.createLinearGradient(0, -150, 0, 40);
  bg.addColorStop(0, p.c.hair);
  bg.addColorStop(1, p.d.hair);
  cel(ctx, back, bg, p.line, LW * 1.5);
  for (const s of [-1, 1]) {
    const q = btp[s > 0 ? 2 : 12];
    ink(ctx, [S(s * 172, -60, 0), [S(s * 176, 20, 0)[0] + ex * 0.4, 20], [q[0] + s * 12, q[1] - 2]], 2.6, p.line);
    const q2 = btp[s > 0 ? 4 : 10];
    ink(ctx, [S(s * 152, -30, 0), [S(s * 150, 40, 0)[0] + ex * 0.4, 44], [q2[0] + s * 34, q2[1] + 4]], 2.2, p.line);
  }
  edge(ctx, back, -side * 7, 6, p.rim);
  ctx.restore();

  o.behind?.(ctx);

  /* — gövde — */
  if (o.body !== false) drawTorso(ctx, p, o, LW);

  /* — atkı kuyruğu (arkada) — */
  if (o.scarf !== false && o.tail !== false) {
    const dir = wind >= 0 ? 1 : -1;
    ribbon(ctx, [dir * 74, 196], {
      len: 300 + Math.abs(wind) * 160,
      ang: dir > 0 ? lerp(1.0, -0.12, clamp(Math.abs(wind) * 1.3)) : Math.PI - lerp(1.0, -0.12, clamp(Math.abs(wind) * 1.3)),
      w: 64,
      amp: 16 + Math.abs(wind) * 30,
      t,
      speed: 4 + Math.abs(wind) * 5,
      droop: 60 * (1 - clamp(Math.abs(wind))),
      base: p.c.scarf,
      shade: p.d.scarf,
      light: p.scarfH,
      line: p.line,
      lw: LW,
    });
  }

  /* — yüz — */
  headOn();
  const face = new Path2D();
  spline(
    face,
    (
      [
        [-127, -80, -4],
        [-131, -14, 8],
        [-127, 42, 20],
        [-108, 90, 38],
        [-62, 131, 58],
        [-20, 153, 70],
        [0, 157, 72],
        [20, 153, 70],
        [62, 131, 58],
        [108, 90, 38],
        [127, 42, 20],
        [131, -14, 8],
        [127, -80, -4],
        [80, -160, 0],
        [0, -185, 0],
        [-80, -160, 0],
      ] as P3[]
    ).map(([x, y, z]) => C(x, y, z)),
    true,
  );
  cel(ctx, face, p.c.skin, p.line, LW);
  edge(ctx, face, side * -13, -7, p.d.skin);
  edge(ctx, face, side * -3.5, 0, css(o.light.rim, o.light.rimA * 0.55));

  /* — ön saç yolu — */
  const ft: P3[] = [
    [160, -22, 12],
    [137, 122, 34],
    [112, -10, 74],
    [97, 20, 88],
    [80, -48, 92],
    [56, 27, 98],
    [38, -56, 102],
    [8, 37, 106],
    [-16, -54, 104],
    [-46, 27, 102],
    [-66, -46, 96],
    [-92, 19, 88],
    [-111, -10, 74],
    [-138, 124, 34],
    [-160, -22, 12],
  ];
  const ftp = ft.map(([x, y, z], i): Pt => {
    const tip = i % 2 === 1;
    const [dx, dy] = wv(i, tip ? (i === 1 || i === 13 ? 30 : 20) : 4);
    const q = z > 60 ? C(x, y, z) : S(x, y, z);
    return [q[0] + dx, q[1] + dy];
  });
  const front = new Path2D();
  const fringe = new Path2D();
  const bendF = (i: number): Pt => {
    if (i === 1) return [13, 0];
    if (i === 14) return [-13, 0];
    return ft[i][0] > 14 ? [5, 3] : [-7, 3];
  };
  for (const q of [front, fringe]) {
    q.moveTo(ftp[0][0], ftp[0][1]);
    clumps(q, ftp, bendF);
  }
  spline(
    front,
    [
      ftp[14],
      S(-172, -92, 4),
      S(-150, -160, 4),
      S(-92, -208, 4),
      S(-6, -227, 4),
      S(86, -212, 4),
      S(148, -162, 4),
      S(173, -92, 4),
      ftp[0],
    ],
    false,
    false,
  );
  front.closePath();

  /* saçın yüze düşen gölgesi */
  ctx.save();
  ctx.clip(face);
  ctx.translate(side * -5, 15);
  ctx.fillStyle = p.d.skin;
  ctx.fill(front);
  ctx.restore();

  /* yanak */
  const bl = o.blush ?? 0.35;
  if (bl > 0) {
    ctx.save();
    ctx.clip(face);
    for (const sx of [-1, 1]) {
      const [bx, by] = F(sx * 84, 82);
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(1, 0.55);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
      g.addColorStop(0, css(p.blush, 0.62 * bl));
      g.addColorStop(1, css(p.blush, 0));
      ctx.fillStyle = g;
      ctx.fillRect(-44, -44, 88, 88);
      ctx.restore();
      if (bl > 0.5)
        for (let k = -1; k <= 1; k++)
          ink(ctx, [[bx + k * 12 + 4, by - 7], [bx + k * 12 - 4, by + 7]], 2.4, css(p.blush, 0.85));
    }
    ctx.restore();
  }

  /* burun */
  {
    const n = F(2 + sy * 6, 70);
    ink(ctx, [[n[0] - 1 - sy * 8, n[1] - 11], [n[0] + 3 + sy * 7, n[1] - 1], [n[0] - 4 + sy * 3, n[1] + 3]], 3, p.skinLine);
  }

  /* — gözler — */
  for (const sd of [-1, 1]) drawEye(ctx, p, o, sd, F, face);

  /* — ağız — */
  drawMouth(ctx, p, o, F);

  /* alttan vuran ışık */
  if (o.under) {
    ctx.save();
    ctx.clip(face);
    glow(ctx, 0, 230, 300, [255, 226, 150], 0.55 * o.under, 'lighter');
    ctx.restore();
  }

  /* — ön saç — */
  cel(ctx, front, p.c.hair);
  ctx.save();
  ctx.clip(front);
  // uçlara doğru koyulaşma
  const g = ctx.createLinearGradient(0, -70, 0, 90);
  g.addColorStop(0, css(mulc(rgb('#271c42'), o.light.amb), 0));
  g.addColorStop(1, css(mulc(rgb('#1d1436'), o.light.amb), 0.85));
  ctx.fillStyle = g;
  ctx.fillRect(-260, -80, 520, 260);
  // parlak halka: tel tel, uçları sivri
  const yc = (x: number) => -132 + 0.0023 * (x - 30 * sy) ** 2 - sp * 30;
  ctx.fillStyle = p.hairH;
  const HL = [
    [-146, 20, 16, 14], [-122, 30, 26, 30], [-90, 22, 18, 20], [-66, 40, 30, 46], [-24, 26, 22, 26],
    [4, 46, 30, 52], [52, 24, 20, 24], [78, 36, 26, 40], [116, 18, 14, 16], [136, 16, 10, 12],
  ];
  for (const [hx, hw, h1, h2] of HL) {
    const x0 = hx + 16 * sy;
    const x1 = x0 + hw;
    const tx = (x0 + x1) / 2 + ((x0 + x1) / 2 - 20) * 0.07;
    const q = new Path2D();
    q.moveTo(x0, yc(x0) - h1 * 0.4);
    q.quadraticCurveTo((x0 + x1) / 2, yc((x0 + x1) / 2) - h1 * 0.75, x1, yc(x1) - h1 * 0.4);
    q.quadraticCurveTo(x1 + (x1 - 20) * 0.03, yc(x1) + h2 * 0.25, tx, yc(tx) + h2);
    q.quadraticCurveTo(x0 + (x0 - 20) * 0.03, yc(x0) + h2 * 0.25, x0, yc(x0) - h1 * 0.4);
    ctx.globalAlpha = 0.6;
    ctx.fill(q);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.strokeStyle = p.line;
  ctx.lineWidth = LW;
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 3;
  ctx.stroke(fringe);
  ctx.lineJoin = 'round';
  // tel çizgileri
  const crown = S(20, -206, 20);
  const strands: [number, number][] = [
    [2, 0.86],
    [4, 0.9],
    [6, 0.92],
    [8, 0.92],
    [10, 0.9],
    [12, 0.86],
  ];
  for (const [i, k] of strands) {
    const v = ftp[i];
    const st = 0.5 + 0.16 * Math.sin(i * 2.3) + (1 - k);
    const at = (u: number): Pt => [
      lerp(crown[0], v[0], u) + (v[0] - crown[0]) * 0.3 * Math.sin(Math.PI * u),
      lerp(crown[1], v[1], u) - 10 * Math.sin(Math.PI * u),
    ];
    ink(ctx, [at(st), at(lerp(st, 1, 0.5)), v], (u) => 0.5 + 3.2 * u, p.line);
  }
  for (const [i, dx] of [
    [3, 4],
    [7, 6],
    [9, -6],
    [11, -4],
  ] as const) {
    const a = ftp[i];
    ink(ctx, [[a[0] + dx * 1.2, a[1] - 74], [a[0] + dx * 1.6, a[1] - 38], [a[0] + dx * 0.2, a[1] - 8]], 2, p.line);
  }
  // tepe girdabı
  ink(ctx, [[crown[0] - 40, crown[1] + 16], [crown[0] - 14, crown[1] + 2], [crown[0] + 4, crown[1] + 4]], 2.4, p.line);
  ink(ctx, [[crown[0] + 46, crown[1] + 18], [crown[0] + 22, crown[1] + 4], [crown[0] + 4, crown[1] + 4]], 2.4, p.line);
  // kaşlar saçın üstünde
  drawBrows(ctx, p, o, F);
  // tepedeki asi tutam
  const ah = Math.sin(t * 3) * 6 + wind * 26;
  const a0 = S(8, -222, 0);
  ink(
    ctx,
    [a0, [a0[0] + 6 + ah * 0.3, a0[1] - 26 - lift * 14], [a0[0] + 30 + ah, a0[1] - 42 - lift * 22], [a0[0] + 52 + ah * 1.5, a0[1] - 30 - lift * 30]],
    (u) => 12 * (1 - u) ** 0.8 + 0.6,
    p.c.hair,
  );
  ink(
    ctx,
    [[a0[0] - 6, a0[1] + 2], [a0[0] + ah * 0.3, a0[1] - 30 - lift * 14], [a0[0] + 28 + ah, a0[1] - 48 - lift * 22], [a0[0] + 53 + ah * 1.5, a0[1] - 31 - lift * 30]],
    2.6,
    p.line,
  );
  ctx.restore();

  /* — atkı — */
  if (o.scarf !== false) drawScarf(ctx, p, LW, side, t, wind);
  if (o.hands) drawCup(ctx, p, LW, side);
  ctx.restore();
}

/* ───────────── göz ───────────── */
function drawEye(ctx: Ctx, p: Pal, o: Ela, sd: number, F: (x: number, y: number) => Pt, face: Path2D) {
  const op = clamp(o.open ?? 1, 0, 1.15);
  const sm = clamp(o.smile ?? 0);
  const E = (u: number, v: number): Pt => F(sd * (64 + u), 36 + v);
  const mixP = (a: Pt[], b: Pt[], k: number): Pt[] => a.map((q, i) => [lerp(q[0], b[i][0], k), lerp(q[1], b[i][1], k)]);
  const upOpen: Pt[] = [
    [-33, 4],
    [-22, -26],
    [3, -40],
    [27, -30],
    [39, -4],
  ];
  const tl = o.tilt ?? 0;
  upOpen.forEach((q, i) => {
    q[1] += tl > 0 ? tl * [12, 13, 7, 1, -2][i] : -tl * [-2, 0, 4, 9, 9][i];
  });
  const upShut: Pt[] = [
    [-34, 14],
    [-19, 21],
    [3, 24],
    [24, 19],
    [39, 7],
  ];
  const upSmile: Pt[] = [
    [-35, 19],
    [-19, -1],
    [2, -9],
    [23, -3],
    [39, 17],
  ];
  const shut = mixP(upShut, upSmile, sm);
  const up = mixP(shut, upOpen, clamp(op, 0, 1.15));
  const flick: Pt = [50, lerp(up[4][1], up[4][1] - 13, 0.9)];
  const dark = p.line;
  ctx.save();
  ctx.clip(face);

  if (op > 0.12) {
    const k = clamp(op);
    const low: Pt[] = (
      [
        [37, 6],
        [30, 26],
        [11, 38],
        [-13, 36],
        [-29, 21],
      ] as Pt[]
    ).map(([u, v]) => [u, lerp(20, v, 0.35 + 0.65 * k) - sm * 9 * k]);
    const shape = blob([...up.map(([u, v]) => E(u, v)), ...low.map(([u, v]) => E(u, v))]);
    ctx.fillStyle = p.eyeWhite;
    ctx.fill(shape);
    ctx.save();
    ctx.clip(shape);
    const [lx, ly] = o.look ?? [0, 0];
    const cu = 1 + sd * lx * 10;
    const cv = -1 + ly * 9;
    const [cx, cyy] = E(cu, cv);
    const kx = Math.abs(E(cu + 8, cv)[0] - E(cu - 8, cv)[0]) / 16;
    const sc = o.iris ?? 1;
    const rx = 26 * kx * sc;
    const ry = 35 * sc;
    // iris: gözlerinde alacakaranlık
    const g = ctx.createLinearGradient(0, cyy - ry, 0, cyy + ry);
    const am = mixc(o.light.amb, [1, 1, 1], 0.55);
    const q = (h: string) => css(mulc(rgb(h), am));
    g.addColorStop(0, q('#1c1444'));
    g.addColorStop(0.34, q('#3d2b8c'));
    g.addColorStop(0.62, q('#b0509e'));
    g.addColorStop(0.84, q('#ff9a6e'));
    g.addColorStop(1, q('#ffd89a'));
    const iris = ell(cx, cyy, rx, ry);
    ctx.fillStyle = g;
    ctx.fill(iris);
    // ışınlar
    ctx.save();
    ctx.clip(iris);
    ctx.strokeStyle = 'rgba(255,226,190,.28)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 9; i++) {
      const a = 0.35 + (i / 8) * 2.45;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rx * 0.45, cyy + Math.sin(a) * ry * 0.45);
      ctx.lineTo(cx + Math.cos(a) * rx * 0.92, cyy + Math.sin(a) * ry * 0.92);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = q('#170f38');
    ctx.lineWidth = 3.4;
    ctx.stroke(iris);
    ctx.fillStyle = q('#120a30');
    ctx.fill(ell(cx, cyy - 1, rx * 0.4, ry * 0.42));
    // üst kapak gölgesi
    ctx.save();
    ctx.translate(0, 9);
    const sh = new Path2D();
    const top = up.map(([u, v]) => E(u, v));
    spline(sh, top);
    sh.lineTo(top[4][0] + sd * 40, top[4][1] - 90);
    sh.lineTo(top[0][0] - sd * 40, top[0][1] - 90);
    sh.closePath();
    ctx.fillStyle = 'rgba(48,30,96,.34)';
    ctx.fill(sh);
    ctx.restore();
    // parıltılar
    const refl = o.refl ?? 0;
    if (refl > 0) {
      ctx.save();
      ctx.globalAlpha = refl;
      ctx.fillStyle = '#fff4c4';
      ctx.fill(star(cx + 1, cyy + 5, 15 * sc, 6.4 * sc, 5));
      ctx.restore();
      glow(ctx, cx, cyy + 4, 34 * sc, [255, 220, 140], 0.65 * refl);
    }
    ctx.fillStyle = 'rgba(255,255,255,.97)';
    ctx.fill(ell(cx - 9 * kx * sc, cyy - 14 * sc, 8.2 * kx * sc, 10.5 * sc, 0.25));
    ctx.fill(ell(cx + 10 * kx * sc, cyy + 15 * sc, 4.2 * kx * sc, 5 * sc));
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.fill(ell(cx + 11 * kx * sc, cyy - 11 * sc, 2.6 * kx * sc, 3.2 * sc));
    // yaş
    if (o.tear) {
      ctx.fillStyle = `rgba(255,255,255,${0.55 * o.tear})`;
      const [tx, ty] = E(2, 32);
      ctx.fill(ell(tx, ty, 30 * kx, 7 + 2 * Math.sin(o.t * 6)));
    }
    ctx.restore();
    // alt kirpik
    ink(ctx, [E(37, 7), E(31, low[1][1] + 1), E(13, low[2][1] + 1.5)], 3, dark);
  }
  ctx.restore();

  // üst kirpik — en kalın çizgi
  const lash = up.map(([u, v]): Pt => E(u, v - (op > 0.12 ? 3 : 0)));
  const kk = op > 0.12 ? 1 : 0.62;
  ink(ctx, [...lash, E(flick[0], op > 0.12 ? flick[1] : up[4][1] + (sm > 0.5 ? 3 : -3))], (u) => {
    const v = clamp(u * 1.12);
    return (4 + 9.5 * Math.sin((v * Math.PI) / 1.7)) * kk * (u > 0.82 ? Math.max(0.06, (1 - u) / 0.18) : 1);
  }, dark, 7);
  if (op > 0.3) {
    ink(ctx, [E(30, up[3][1] + 2), E(42, up[3][1] - 8)], (u) => 5 * (1 - u) + 0.5, dark, 4);
    // çift kapak
    ink(ctx, [E(-20, up[1][1] - 15), E(4, up[2][1] - 14), E(31, up[3][1] - 14)], 2.4, p.skinLine);
  } else {
    ink(ctx, [E(27, up[3][1] + (sm > 0.5 ? 2 : 0)), E(38, up[3][1] + (sm > 0.5 ? -7 : 14))], (u) => 4 * (1 - u) + 0.5, dark, 4);
  }

  // süzülen gözyaşı
  if (o.tear && o.tear > 0.6) {
    const f = (o.t * 0.42 + (sd > 0 ? 0.35 : 0)) % 1;
    const a = E(12, 38);
    const b = F(sd * 84, 116);
    const x = lerp(a[0], b[0], f);
    const y = lerp(a[1], b[1], f * f);
    ctx.save();
    ctx.globalAlpha = clamp((1 - f) * 3) * o.tear;
    const d = new Path2D();
    d.moveTo(x, y - 13);
    d.quadraticCurveTo(x + 8, y + 1, x, y + 7);
    d.quadraticCurveTo(x - 8, y + 1, x, y - 13);
    cel(ctx, d, 'rgba(214,236,255,.92)', 'rgba(110,130,200,.7)', 1.6);
    ctx.fillStyle = '#fff';
    ctx.fill(ell(x - 2, y + 1, 1.8, 2.6));
    ctx.restore();
  }
}

function drawBrows(ctx: Ctx, p: Pal, o: Ela, F: (x: number, y: number) => Pt) {
  const r = o.brow ?? 0;
  const k = o.tilt ?? 0;
  for (const sd of [-1, 1]) {
    const B = (u: number, v: number) => F(sd * (64 + u), 36 + v);
    ink(
      ctx,
      [B(-29, -57 - r * 11 + k * 13), B(-4, -68 - r * 13 + k * 3), B(22, -66 - r * 11 - k * 3), B(38, -55 - r * 8 - k * 5)],
      (u) => 1 + 6.4 * Math.sin(Math.PI * clamp(u * 0.86 + 0.1)) ** 0.8,
      p.line,
    );
  }
}

function drawMouth(ctx: Ctx, p: Pal, o: Ela, F: (x: number, y: number) => Pt) {
  const m = o.mouth ?? 'flat';
  const mo = clamp(o.mo ?? 0.6);
  const M = (x: number, y: number) => F(x, 108 + y);
  const line = p.line;
  const inside = css(mulc(rgb('#84263f'), o.light.amb));
  const tongue = css(mulc(rgb('#ef7b7d'), o.light.amb));
  const teeth = css(mulc(rgb('#fffaf4'), mixc(o.light.amb, [1, 1, 1], 0.4)));
  if (m === 'flat') return ink(ctx, [M(-13, 0), M(0, 2), M(13, 0)], 3.2, line);
  if (m === 'smile') return ink(ctx, [M(-22, -4), M(-10, 5), M(0, 7), M(10, 5), M(22, -4)], 3.6, line);
  if (m === 'sad') return ink(ctx, [M(-15, 6), M(0, -1), M(15, 6)], 3.4, line);
  if (m === 'wavy') return ink(ctx, [M(-22, 4), M(-11, -3), M(0, 3), M(11, -3), M(22, 4)], 3.4, line);
  if (m === 'grit') {
    const b = blob([M(-29, -5), M(0, -9), M(29, -5), M(28, 9), M(0, 13), M(-28, 9)]);
    cel(ctx, b, teeth, line, 3.2);
    ink(ctx, [M(-27, 2), M(0, 2), M(27, 2)], 2, line);
    for (const x of [-14, 0, 14]) ink(ctx, [M(x, -8), M(x, 11)], 1.5, line);
    return;
  }
  const joy = m === 'joy';
  const w = m === 'o' ? 11 + 3 * mo : joy ? 30 : 19 + 4 * mo;
  const h = m === 'o' ? 8 + 14 * mo : (joy ? 14 : 5) + (joy ? 24 : 26) * mo;
  const top = m === 'o' ? -h * 0.55 : joy ? -5 : -4;
  const b = new Path2D();
  if (m === 'o') spline(b, [M(-w, 2), M(0, top), M(w, 2), M(0, h * 0.8)], true, true, 1 / 4);
  else {
    const a = M(-w, joy ? -6 : -1);
    const c = M(w, joy ? -6 : -1);
    const t1 = M(0, top + 6);
    const b1 = M(-w * 0.82, h);
    const b2 = M(w * 0.82, h);
    b.moveTo(a[0], a[1]);
    b.quadraticCurveTo(t1[0], t1[1], c[0], c[1]);
    b.bezierCurveTo(b2[0], b2[1], b1[0], b1[1], a[0], a[1]);
    b.closePath();
  }
  cel(ctx, b, inside, line, 3.4);
  ctx.save();
  ctx.clip(b);
  const tg = M(0, h * (m === 'o' ? 0.95 : 0.86));
  ctx.fillStyle = tongue;
  ctx.fill(ell(tg[0], tg[1], w * 0.7, h * 0.36));
  if (m !== 'o' && h > 12) {
    const a = M(-w, -8);
    const c = M(w, 3.5);
    ctx.fillStyle = teeth;
    ctx.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]);
  }
  ctx.restore();
  ctx.strokeStyle = line;
  ctx.lineWidth = 3.4;
  ctx.stroke(b);
}

/* ───────────── gövde ───────────── */
function drawTorso(ctx: Ctx, p: Pal, o: Ela, LW: number) {
  const side = o.light.side;
  // kapüşon
  const hood = blob([
    [-100, 124],
    [-152, 168],
    [-168, 228],
    [-120, 268],
    [0, 284],
    [120, 268],
    [168, 228],
    [152, 168],
    [100, 124],
    [0, 150],
  ]);
  cel(ctx, hood, p.d.coat, p.line, LW);
  // boyun
  const neck = poly([
    [-34, 110],
    [34, 110],
    [40, 230],
    [-40, 230],
  ]);
  cel(ctx, neck, p.d.skin, p.line, LW);
  const coat = new Path2D();
  coat.moveTo(-58, 214);
  coat.bezierCurveTo(-118, 218, -172, 236, -190, 296);
  coat.bezierCurveTo(-214, 380, -230, 520, -234, 900);
  coat.lineTo(234, 900);
  coat.bezierCurveTo(230, 520, 214, 380, 190, 296);
  coat.bezierCurveTo(172, 236, 118, 218, 58, 214);
  coat.quadraticCurveTo(0, 262, -58, 214);
  coat.closePath();
  cel(ctx, coat, p.c.coat, p.line, LW);
  edge(ctx, coat, -side * -34, -6, p.d.coat);
  // atkının gölgesi
  ctx.save();
  ctx.clip(coat);
  ctx.fillStyle = p.d.coat;
  ctx.fill(ell(side * -14, 206, 146, 62));
  ctx.restore();
  edge(ctx, coat, -side * 6, 4, p.rim);
  // kol ayrımı, patı, düğmeler
  ink(ctx, [[-134, 340], [-142, 460], [-140, 700]], 4, p.line);
  ink(ctx, [[134, 340], [142, 460], [140, 700]], 4, p.line);
  ink(ctx, [[-2, 250], [2, 420], [0, 760]], 3.4, p.line);
  for (const y of [322, 418, 514]) {
    ink(ctx, [[-52, y + 2], [-20, y - 6], [10, y]], 6, p.line);
    ink(ctx, [[60, y + 2], [36, y - 5], [8, y]], 6, p.line);
    const b = new Path2D();
    b.ellipse(2, y, 24, 9, -0.05, 0, TAU);
    cel(ctx, b, p.c.wood, p.line, LW * 0.8);
  }
}

function drawScarf(ctx: Ctx, p: Pal, LW: number, side: number, t: number, wind: number) {
  const b = Math.sin(t * 1.6) * 1.5;
  const wrap = blob([
    [-104, 112 + b],
    [-64, 143 + b],
    [0, 160 + b],
    [64, 143 + b],
    [104, 112 + b],
    [130, 146],
    [128, 192],
    [92, 226],
    [30, 244],
    [-34, 244],
    [-94, 226],
    [-129, 192],
    [-131, 146],
  ]);
  cel(ctx, wrap, p.c.scarf, p.line, LW * 1.1);
  edge(ctx, wrap, -side * -12, -15, p.d.scarf);
  ctx.save();
  ctx.clip(wrap);
  ink(ctx, [[-120, 142], [-64, 184], [16, 204], [112, 188]], (u) => 1.5 + 5 * Math.sin(Math.PI * u), p.d.scarf);
  ink(ctx, [[-122, 168], [-70, 206], [-6, 224], [60, 224]], 3, p.line);
  ink(ctx, [[122, 142], [70, 176], [22, 186]], 3, p.line);
  ink(ctx, [[-104, 122], [-58, 156], [0, 172], [58, 156], [104, 122]], (u) => 8 * Math.sin(Math.PI * u), p.scarfH);
  ctx.restore();
  edge(ctx, wrap, -side * 5, 4, p.rim);
  // düğüm
  const d = wind >= 0 ? 1 : -1;
  const knot = blob([
    [d * 50, 178],
    [d * 92, 172],
    [d * 106, 206],
    [d * 82, 238],
    [d * 48, 224],
  ]);
  cel(ctx, knot, p.c.scarf, p.line, LW);
  edge(ctx, knot, 4, -9, p.d.scarf);
}

/** Yıldızı tutan avuçlar: parmak uçları öne kıvrık */
function drawCup(ctx: Ctx, p: Pal, LW: number, side: number) {
  for (const s of [-1, 1]) {
    const sl = new Path2D();
    sl.moveTo(s * 236, 700);
    sl.bezierCurveTo(s * 232, 560, s * 190, 470, s * 116, 410);
    sl.lineTo(s * 74, 478);
    sl.bezierCurveTo(s * 112, 520, s * 122, 600, s * 118, 700);
    sl.closePath();
    cel(ctx, sl, p.c.coat, p.line, LW);
    edge(ctx, sl, side * 12, -16, p.d.coat);
    const cuff = limb([s * 114, 410], [s * 76, 476], 13, 13);
    cel(ctx, cuff, p.c.coat, p.line, LW);
  }
  // iki el tek kâse: üst kenar parmak uçları
  const bowl = new Path2D();
  const n = 8;
  const w = 23;
  const x0 = (-n * w) / 2;
  const ty = (x: number) => 398 - 0.0026 * x * x;
  bowl.moveTo(x0 - 16, 424);
  bowl.quadraticCurveTo(x0 - 12, 396, x0, ty(x0) + 8);
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w;
    const b = a + w;
    const y = ty(a + w / 2) - 13;
    bowl.bezierCurveTo(a + 1, y, b - 1, y, b, ty(b) + 8);
  }
  bowl.quadraticCurveTo(-x0 + 12, 396, -x0 + 16, 424);
  bowl.bezierCurveTo(100, 462, 52, 486, 0, 484);
  bowl.bezierCurveTo(-52, 486, -100, 462, x0 - 16, 424);
  bowl.closePath();
  cel(ctx, bowl, p.c.skin, p.line, LW);
  edge(ctx, bowl, 0, -17, p.d.skin);
  for (let i = 1; i < n; i++) {
    const a = x0 + i * w;
    const mid = i === n / 2;
    ink(ctx, [[a, ty(a) + 7], [a * 0.97, ty(a) + 22], [a * 0.92, ty(a) + (mid ? 74 : 38)]], (u) => 3 * (1 - u * 0.7), mid ? p.line : p.skinLine);
  }
  for (const s of [-1, 1]) {
    const th = limb([s * 104, 426], [s * 90, 372], 13, 10);
    cel(ctx, th, p.c.skin, p.line, LW * 1.8);
    ctx.fillStyle = p.c.skin;
    ctx.fill(th);
    edge(ctx, th, s * -4, -4, p.d.skin);
  }
}
