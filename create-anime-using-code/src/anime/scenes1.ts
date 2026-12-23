/** Birinci yarı: masal → başlık → günbatımı → sönen yıldızlar → Zerre → Karaltı uyanıyor. */
import {
  type Ctx,
  type Pt,
  H,
  LIGHT,
  TAU,
  W,
  blit,
  blob,
  blurred,
  clamp,
  css,
  edge,
  ell,
  fillAll,
  glint,
  glow,
  hash,
  inCubic,
  ink,
  inOut,
  layer,
  lerp,
  limb,
  mixLight,
  noise,
  outBack,
  outCubic,
  outElastic,
  poly,
  ribbon,
  seg,
  smooth,
  star,
  twos,
  vgrad,
  win,
} from './core';
import { type Mouth, drawEla } from './ela';
import { drawElaBack } from './elaBody';
import { drawKaralti, drawSimit, drawZerre } from './cast';
import { bolt, cam, comet, focusLines, kana, lettering, motes, rays, ring, scatter, shake, text } from './fx';
import { lip } from './script';
import {
  CLOUD,
  antenna,
  bokeh,
  bridge,
  chimney,
  cirrus,
  cumulus,
  dish,
  farLights,
  farShore,
  ferry,
  flowerPot,
  gull,
  kizKulesi,
  laundry,
  milky,
  nearLights,
  nearShore,
  sea,
  skyDusk,
  skyNight,
  stars,
  terrace,
  tileRoof,
} from './world';

/** t: plan içi saniye, d: plan süresi, T: film zamanı */
export type Draw = (ctx: Ctx, t: number, d: number, T: number) => void;

/** Ela'nın ağzı: konuşuyorsa harfe göre, susuyorsa verilen ifade */
export function say(T: number, rest: Mouth, loud = false): { mouth: Mouth; mo: number } {
  const l = lip('ela', T);
  if (l.mo > 0.3) return { mouth: l.round ? 'o' : 'open', mo: l.mo * (loud ? 1 : 0.62) };
  if (l.mo > 0) return { mouth: 'open', mo: 0.08 };
  return { mouth: rest, mo: 0.5 };
}
/** Göz kırpma: verilen anlarda kapanır */
export const blinkAt = (t: number, at: number[], len = 0.17) => {
  for (const b of at) if (t >= b && t < b + len) return t < b + 0.05 || t > b + len - 0.05 ? 0.4 : 0;
  return 1;
};

/* ───────────── ortak dekorlar ───────────── */
function duskSky(ctx: Ctx, px: number) {
  const c = layer('dusk-sky', W + 400, 720, (g) => {
    skyDusk(g, W + 400, 720);
    cirrus(g, 3, 50, 320, '#ffb6a6', 0.55, W + 400);
    cirrus(g, 14, 300, 560, '#ffd9a8', 0.35, W + 400);
    glow(g, 900, 612, 620, [255, 196, 120], 0.55);
    cumulus(g, 430, 585, 980, 330, 4, CLOUD.dusk, [0.4, -0.35]);
    cumulus(g, 1390, 500, 860, 330, 8, CLOUD.high, [-0.45, -0.35]);
    cumulus(g, 2080, 590, 620, 230, 12, CLOUD.dusk, [-0.5, -0.3]);
    glow(g, 900, 612, 300, [255, 232, 170], 0.95);
    g.fillStyle = '#fff6d6';
    g.fill(ell(900, 614, 44, 44));
  });
  blit(ctx, c, -40 - px * 0.12, 0, W + 400, 720);
}
interface DuskOpt {
  px: number;
  even: number;
  far?: number;
  near?: number;
  ferry?: Pt;
}
function duskWorld(ctx: Ctx, t: number, o: DuskOpt) {
  duskSky(ctx, o.px);
  const fx = o.far ?? -120 - o.px * 0.35;
  bridge(ctx, fx - 160, fx + 560, 634, 96, '#a8688f', 0.6);
  farShore(ctx, 'dusk', fx);
  farLights(ctx, fx, 0, 0.15 + o.even * 0.6);
  sea(ctx, t, {
    y0: 640,
    top: '#ffb68a',
    mid: '#b8658d',
    bot: '#35286a',
    wave: [255, 216, 176],
    wa: 0.34,
    shines: [{ x: 860 - o.px * 0.12, w: 250, c: [255, 214, 140], a: 0.62 * (1 - o.even * 0.5) }],
  });
  if (o.ferry) ferry(ctx, o.ferry[0], o.ferry[1], 0.78, t);
  if (o.near !== undefined) {
    nearShore(ctx, 'dusk', o.near);
    nearLights(ctx, o.near, 0, 0.25 + o.even * 0.75);
  }
  if (o.even > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    fillAll(ctx, css([112, 100, 196], 1), o.even * 0.62);
    ctx.restore();
  }
}
interface NightOpt {
  far?: number;
  near?: number;
  farA?: number | ((u: number) => number);
  nearA?: number | ((u: number) => number);
  dead?: number;
  sky?: boolean;
  y?: number;
  shines?: Parameters<typeof sea>[2]['shines'];
  behind?: () => void;
}
export function nightWorld(ctx: Ctx, t: number, o: NightOpt) {
  const y = o.y ?? 0;
  if (o.sky !== false) skyNight(ctx, W, H, 640 + y);
  o.behind?.();
  const fx = o.far ?? -300;
  const dead = o.dead ?? 0;
  farShore(ctx, 'night', fx, y);
  if (dead > 0) farShore(ctx, 'dead', fx, y, dead);
  farLights(ctx, fx, y, o.farA ?? 1);
  sea(ctx, t, {
    y0: 640 + y,
    top: '#2b2e78',
    mid: '#171b52',
    bot: '#080a28',
    wave: [150, 168, 240],
    wa: 0.28,
    shines: o.shines,
  });
  if (dead > 0) {
    ctx.fillStyle = css([8, 8, 34], 0.5 * dead);
    ctx.fillRect(-60, 640 + y, W + 120, H);
  }
  if (o.near !== undefined) {
    nearShore(ctx, 'night', o.near, y);
    if (dead > 0) nearShore(ctx, 'dead', o.near, y, dead);
    nearLights(ctx, o.near, y, o.nearA ?? 1);
  }
}
export const blurDusk = (ctx: Ctx, z = 1, dx = 0) =>
  blit(
    ctx,
    blurred('blur-dusk', W, H, (g) => duskWorld(g, 3, { px: 480, even: 0.35, near: 1240 }), 13),
    -(W * (z - 1)) / 2 + dx,
    -(H * (z - 1)) / 2,
    W * z,
    H * z,
  );
export const blurNight = (ctx: Ctx, z = 1, dx = 0, dy = 0) =>
  blit(
    ctx,
    blurred('blur-night', W, H, (g) => nightWorld(g, 3, { near: 1100 }), 12),
    -(W * (z - 1)) / 2 + dx,
    -(H * (z - 1)) / 2 + dy,
    W * z,
    H * z,
  );
export function dreadSky(ctx: Ctx, t: number, a = 1) {
  const c = layer(
    'dread-sky',
    W + 500,
    H,
    (g) => {
      g.fillStyle = vgrad(g, 0, H, [
        [0, '#05040f'],
        [0.4, '#120c30'],
        [0.75, '#2a1a58'],
        [1, '#3b2470'],
      ]);
      g.fillRect(0, 0, W + 500, H);
      for (const [x, y, w, h, s] of [
        [300, 300, 1000, 260, 31],
        [1500, 260, 1200, 300, 35],
        [900, 470, 1100, 260, 38],
        [2100, 520, 900, 260, 42],
        [100, 600, 900, 240, 44],
      ])
        cumulus(g, x, y, w, h, s, CLOUD.dread, [0.1, -0.5]);
    },
    0.6,
  );
  blit(ctx, c, -250 + Math.sin(t * 0.08) * 120, 0, W + 500, H, a);
}

/* ───────────── 1. DEDEMİN MASALI ───────────── */
export function grandpa(ctx: Ctx, x: number, y: number, s: number, t: number) {
  const col = '#0b0b2a';
  const rim = 'rgba(134,158,238,.85)';
  const point = seg(t, 5.2, 6.6, inOut);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const part = (p: Path2D) => {
    ctx.fillStyle = col;
    ctx.fill(p);
    edge(ctx, p, -2.4, 2.4, rim);
  };
  // çocuk Ela
  part(blob([[-126, 2], [-120, -52], [-108, -78], [-84, -78], [-72, -52], [-66, 2]]));
  part(limb([-80, -68], [-56, -92], 8, 6));
  part(blob([[-124, -70], [-128, -100], [-116, -124], [-96, -132], [-76, -124], [-64, -100], [-68, -70], [-80, -76], [-96, -70], [-112, -76]]));
  ink(ctx, [[-96, -130], [-92, -146], [-80, -150]], 5, col);
  // dede
  part(limb([-14, -40], [-16, 0], 17, 14));
  part(limb([14, -40], [16, 0], 17, 14));
  part(limb([-26, -140], [-54, -92], 14, 9));
  part(blob([[-34, -152], [-44, -80], [-46, -22], [0, -14], [46, -22], [42, -84], [34, -152], [0, -164]]));
  const el: Pt = [lerp(48, 78, point), lerp(-96, -184, point)];
  const wr: Pt = [lerp(44, 122, point), lerp(-52, -232, point)];
  const arm = new Path2D();
  limb([26, -140], el, 15, 11, arm);
  limb(el, wr, 11, 9, arm);
  part(arm);
  // el: yumruk + işaret parmağı
  const hx = wr[0] + lerp(0, 8, point);
  const hy = wr[1] + lerp(10, -9, point);
  ctx.fillStyle = col;
  ctx.fill(ell(hx, hy, 8.6, 8.6));
  ink(ctx, [[hx, hy], [hx + lerp(1, 13, point), hy + lerp(12, -14, point)]], () => 4.6, col);
  part(ell(4, -187, 24, 27));
  // burun, bıyık, kasket
  part(ell(29, -185, 5.5, 5));
  ink(ctx, [[14, -174], [28, -172], [38, -177]], 8, col);
  part(blob([[-27, -193], [-27, -208], [-10, -219], [14, -218], [30, -207], [46, -199], [47, -195], [26, -195], [0, -193]]));
  // kırmızı atkı — filmdeki ilk renk
  ribbon(ctx, [-10, -160], {
    len: 104, ang: Math.PI * 0.94, w: 18, amp: 11, t, speed: 4.4, base: '#c62f48', shade: '#7c1838', light: '#f0606c', line: '#1a0a24', lw: 1.6, n: 9,
  });
  const wrap = blob([[-26, -168], [4, -162], [30, -168], [32, -154], [4, -146], [-28, -153]]);
  ctx.fillStyle = '#c62f48';
  ctx.fill(wrap);
  edge(ctx, wrap, -2, 3, '#f58a8c');
  ctx.restore();
}
export const prologue: Draw = (ctx, t) => {
  const pan = seg(t, 2.6, 10.6, inOut);
  const back = 1 - pan;
  skyNight(ctx, W, H, 1000, 0.9);
  milky(ctx, 0.95 * seg(t, 0.8, 3.4), -60, -40 - pan * 90, W * 1.08, H * 1.12);
  stars(ctx, t, { seed: 3, n: 560, h: H + 260, dy: -pan * 170, alive: (_x, _y, i) => seg(t, 0.2 + hash(i) * 2.4, 1.2 + hash(i) * 2.4) });
  // kayan yıldız, dedenin işaretiyle
  const k = seg(t, 7.0, 8.1, outCubic);
  if (k > 0 && k < 1) {
    const at = (u: number): Pt => [lerp(1010, 1560, u), lerp(150, 330, u) + 30 * u * u];
    comet(ctx, [at(Math.max(0, k - 0.4)), at(k - 0.2 * k), at(k)], 9, Math.sin(Math.PI * k));
  }
  const oy = 270 + back * 420;
  bridge(ctx, 1240, 2100, 634 + oy, 88, '#2f3478', 1, 0.7, t);
  farShore(ctx, 'night', -520, oy);
  farLights(ctx, -520, oy, 0.95);
  ctx.save();
  ctx.translate(0, 0);
  sea(ctx, t, { y0: 640 + oy, y1: 640 + oy + 300, top: '#2b2e78', bot: '#0b0d30', wave: [170, 180, 240], wa: 0.3, n: 90 });
  ctx.restore();
  // tepe
  const hy = back * 640;
  const hill = blob([[-100, 940 + hy], [260, 868 + hy], [600, 846 + hy], [900, 884 + hy], [1300, 980 + hy], [1980, 1060 + hy], [1980, 1500 + hy], [-100, 1500 + hy]]);
  ctx.fillStyle = '#0a0a26';
  ctx.fill(hill);
  edge(ctx, hill, 0, 3, 'rgba(134,158,238,.6)');
  for (let i = 0; i < 90; i++) {
    const gx = i * 15 - 20;
    const u = gx / 1300;
    const gy = 846 + hy + 150 * (u - 0.44) ** 2 * 3 + (gx > 700 ? (gx - 700) * 0.12 : 0);
    const sw = Math.sin(t * 2 + i * 0.5) * 5;
    ink(ctx, [[gx, gy + 14], [gx + sw * 0.4, gy - 6], [gx + sw, gy - 16 - 12 * hash(i)]], (u2) => 3.4 * (1 - u2) + 0.4, '#0a0a26', 3);
  }
  grandpa(ctx, 620, 856 + hy, 1.12, twos(t));
  fillAll(ctx, '#000', 1 - seg(t, 0, 1.4));
};

/* ───────────── 2. BAŞLIK ───────────── */
export const titleCard: Draw = (ctx, t, d) => {
  skyNight(ctx, W, H, 1000, 0.9);
  ctx.save();
  cam(ctx, W / 2, H / 2, 1.04 + t * 0.012);
  milky(ctx, 1, -60, -130, W * 1.08, H * 1.12);
  stars(ctx, t, { seed: 3, n: 560, h: H + 260, dy: -170 });
  ctx.restore();
  const size = 238;
  const cy = 590;
  const cs = lettering(ctx, 'SON YILDIZ', W / 2 - 30, cy, size, () => 0);
  const O = cs[1];
  const k = seg(t, 0.3, 1.6, (x) => x * x * (2.2 - 1.2 * x));
  const B = (u: number): Pt => {
    const v = 1 - u;
    const p: Pt[] = [[-160, 60], [420, -40], [1250, 260], O];
    return [0, 1].map((j) => v ** 3 * p[0][j] + 3 * v * v * u * p[1][j] + 3 * v * u * u * p[2][j] + u ** 3 * p[3][j]) as Pt;
  };
  const land = t - 1.6;
  if (land > 0) {
    rays(ctx, O[0], O[1], 900, t, [255, 224, 150], 0.16 * seg(land, 0, 0.3) * (1 - 0.6 * seg(land, 0.4, 2)), 16);
    glow(ctx, O[0], O[1], 420, [255, 214, 130], 0.5 * (1 - 0.55 * seg(land, 0.2, 1.4)));
  }
  lettering(ctx, 'SON YILDIZ', W / 2 - 30, cy, size, (i) => seg(land, Math.abs(i - 1) * 0.11, Math.abs(i - 1) * 0.11 + 0.6), {
    sheen: seg(t, 2.6, 4.4),
  });
  if (k < 1) {
    const s: Pt[] = [];
    for (let i = 0; i <= 8; i++) s.push(B(lerp(Math.max(0, k - 0.42), k, i / 8)));
    comet(ctx, s, 15);
  } else {
    const e = outElastic(clamp(land / 1.1));
    const r = 44 * e;
    ctx.save();
    ctx.translate(O[0], O[1]);
    ctx.rotate(Math.sin(t * 1.4) * 0.12);
    glow(ctx, 0, 0, 150, [255, 230, 160], 0.7);
    ctx.fillStyle = '#fff8dc';
    ctx.fill(star(0, 0, r, r * 0.46));
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    glint(ctx, O[0], O[1], 170 + 20 * Math.sin(t * 4), 'rgba(255,240,200,.7)', 0.03);
    ctx.restore();
    ring(ctx, O[0], O[1], 60 + 700 * outCubic(clamp(land / 0.9)), 7, [255, 230, 170], 0.8 * (1 - clamp(land / 0.9)));
    scatter(ctx, O[0], O[1], land / 1.5, { n: 70, R: 620, c: [[255, 236, 180], [255, 200, 120], [190, 200, 255]], size: 12 });
  }
  const u = seg(t, 2.5, 3.4, outCubic);
  if (u > 0) {
    ctx.fillStyle = 'rgba(255,233,192,.85)';
    ctx.fill(poly([[W / 2 - 30 - 420 * u, 656], [W / 2 - 30, 654], [W / 2 - 30 + 420 * u, 656], [W / 2 - 30, 658]]));
    text(ctx, 'bir İstanbul masalı', W / 2 - 30, 730, 46, { a: seg(t, 2.8, 3.6), c: '#ffe9c0', w: 500 });
    kana(ctx, 1742, 404, 46, seg(t, 3.0, 3.9) * 0.92);
  }
  fillAll(ctx, '#0a0a2c', seg(t, d - 0.7, d) * 0.5);
};

/* ───────────── 3. İSTANBUL, GÜN BATIMI ───────────── */
export const duskWide: Draw = (ctx, t, d) => {
  const px = 540 * smooth(clamp(t / d));
  duskWorld(ctx, t, { px, even: 0.06, near: 1830 - px * 1.1, ferry: [1330 - t * 34 - px * 0.55, 798] });
  const tt = twos(t);
  for (let i = 0; i < 7; i++) {
    const s = 0.42 + 0.95 * hash(i + 60) ** 2;
    const x = -160 + ((hash(i) * 2000 + t * (70 + 90 * s)) % 2300);
    const y = 170 + 330 * hash(i + 21) + Math.sin(t * 0.9 + i) * 16;
    gull(ctx, x, y, s, Math.sin(tt * 0.7 + i) > 0.5 ? 0.3 : tt * 8.4 + i * 1.9, '#fff3ea', '#6a4478', -0.06);
  }
  // öne yakın, hızlı geçen martı
  const g = seg(t, 5.4, 7.6, (x) => x);
  if (g > 0 && g < 1) gull(ctx, lerp(2150, -300, g), lerp(620, 250, g), 3, tt * 9, '#e9c3c6', '#4a2f60', -0.12);
  const a = win(t, 1.2, 2.0, 5.6, 6.4);
  if (a > 0) {
    text(ctx, 'İSTANBUL', 128 - (1 - a) * 30, 940, 76, { a, align: 'left', stroke: 'rgba(40,22,80,.55)', sw: 12 });
    text(ctx, 'gün batımı', 132 - (1 - a) * 44, 994, 38, { a, align: 'left', w: 500, c: '#ffe3c2', stroke: 'rgba(40,22,80,.55)', sw: 9 });
  }
};

/* ───────────── 4. ÇATIDA ───────────── */
/** Filmin ana karesi; oynatıcının bekleme ekranı da bunu kullanır */
export function rooftopDusk(ctx: Ctx, t: number, o: { even?: number; z?: number; starA?: number; tilt?: number; ox?: number; props?: boolean }) {
  ctx.save();
  cam(ctx, W / 2 + (o.ox ?? 0), H / 2, o.z ?? 1);
  duskWorld(ctx, t, { px: 540, even: o.even ?? 0.3, far: -230, near: 1230, ferry: [640 - t * 13, 772] });
  const s = o.starA ?? 1;
  if (s > 0) {
    glow(ctx, 742, 196, 170 * s, [255, 240, 206], 0.6);
    glint(ctx, 742, 196, 92 * s * (1 + 0.08 * Math.sin(t * 6)), 'rgba(255,250,232,.95)', 0.06);
    ctx.fillStyle = '#fffdf2';
    ctx.fill(ell(742, 196, 8 * s, 8 * s));
  }
  const tt = twos(t);
  for (let i = 0; i < 3; i++) gull(ctx, ((300 + i * 260 + t * 46) % 2200) - 100, 330 + i * 54 + Math.sin(t + i) * 12, 0.62 - i * 0.1, tt * 8 + i * 2, '#f7dcd8', '#6a4478');
  const props = o.props !== false;
  if (props) laundry(ctx, [-60, 700], [452, 742], tt, 2);
  tileRoof(ctx, 'dusk', 0, 850);
  if (props) {
    antenna(ctx, 470, 874, 1.05, '#34163c');
    chimney(ctx, 270, 884, 1.42, 'dusk');
  }
  // karakterlerin çatıya düşen gölgesi
  ctx.fillStyle = 'rgba(44,18,64,.4)';
  ctx.fill(ell(1160, 906, 230, 24));
  drawElaBack(ctx, { x: 1090, y: 560, s: 0.56, t: tt, light: LIGHT.dusk, wind: 0.42 + 0.14 * Math.sin(t * 0.7), pose: 'sit', tilt: (o.tilt ?? 0) + Math.sin(tt * 0.8) * 0.012 });
  drawSimit(ctx, { x: 1332, y: 742, s: 0.68, t: tt, light: LIGHT.dusk, view: 'back', tilt: (o.tilt ?? 0) * 0.8 });
  ctx.restore();
}
export const rooftop: Draw = (ctx, t, d, T) => {
  const nod = lip('ela', T).mo > 0.3 ? 0.012 : 0;
  rooftopDusk(ctx, t, {
    z: 1 + 0.07 * smooth(t / d),
    even: lerp(0.2, 0.46, t / d),
    starA: outElastic(clamp((t - 0.9) / 1.2)),
    tilt: -0.07 * seg(t, 1.1, 1.8) + nod + (lip('simit', T).mo > 0 ? 0.02 : 0),
    ox: 40 * smooth(t / d),
  });
};

/* ───────────── 5. ELA, YAKIN ───────────── */
export const elaSmile: Draw = (ctx, t, d, T) => {
  blurDusk(ctx, 1.08 + t * 0.006, -t * 5);
  fillAll(ctx, css([60, 44, 130]), 0.16);
  bokeh(ctx, t, 6, 20, 430, 760, 0.5, t * 6);
  const tt = twos(t);
  const soft = seg(t, 4.9, 5.4);
  const m = say(T, 'smile');
  drawSimit(ctx, { x: 1590, y: 850 + Math.sin(tt * 2) * 3, s: 1.22, t: tt, light: LIGHT.dusk, view: 'front', mood: 'calm', look: [-0.8, -0.6], tilt: -0.12, blink: blinkAt(tt, [2.2]) < 1 });
  drawEla(ctx, {
    x: 900 - t * 4, y: 520, s: 1.34 + t * 0.008, t: tt, light: LIGHT.dusk,
    yaw: -0.16 - 0.2 * seg(t, 0.2, 1.1), pitch: 0.12 + 0.08 * seg(t, 0.2, 1.1), roll: -0.03 - 0.03 * soft,
    look: [-0.45, -0.4], open: Math.min(blinkAt(tt, [1.6, 3.9]), 1 - soft), smile: soft, wind: 0.46 + 0.1 * Math.sin(tt * 1.3),
    brow: 0.35, tilt: -0.3, blush: 0.5, ...m,
  });
  motes(ctx, t, { seed: 5, n: 26, a: 0.5, up: 16, sx: 30, c: [255, 210, 150] });
  fillAll(ctx, css([255, 190, 130]), 0.05 + 0.02 * (t / d));
};

/* ───────────── 6. YILDIZ SÖNÜYOR ───────────── */
export const starDies: Draw = (ctx, t) => {
  ctx.fillStyle = vgrad(ctx, 0, H, [
    [0, '#161a54'],
    [0.5, '#4a3d8a'],
    [0.85, '#a8628f'],
    [1, '#d98290'],
  ]);
  ctx.fillRect(0, 0, W, H);
  stars(ctx, t, { seed: 8, n: 60, h: 760, a: 0.35 });
  const f = t < 1.0 ? 1 : t < 2.15 ? 0.45 + 0.55 * Math.abs(noise(t * 17, 3)) * (Math.sin(t * 60) > -0.2 ? 1 : 0.2) : 0;
  const x = W / 2 + (t > 1 ? noise(t * 30, 1) * 5 : 0);
  const y = 470 + (t > 1 ? noise(t * 30, 2) * 5 : 0);
  if (f > 0) {
    glow(ctx, x, y, 520 * f, [255, 236, 190], 0.6 * f);
    rays(ctx, x, y, 640 * f, t, [255, 236, 190], 0.14 * f, 10);
    glint(ctx, x, y, 330 * f, 'rgba(255,252,236,.95)', 0.05);
    glint(ctx, x, y, 130 * f, 'rgba(255,252,236,.9)', 0.12, Math.PI / 4);
    ctx.fillStyle = '#fffef6';
    ctx.fill(ell(x, y, 25 * f, 25 * f));
  }
  const k = clamp((t - 2.15) / 0.9);
  if (t > 2.15) {
    ring(ctx, W / 2, 470, 20 + 90 * outCubic(k), 4, [200, 190, 255], 0.7 * (1 - k));
    for (let i = 0; i < 9; i++) {
      const a = hash(i) * TAU;
      const q = 14 + 46 * outCubic(k) * hash(i + 4);
      ctx.fillStyle = css([196, 184, 232], 0.38 * (1 - k));
      ctx.fill(ell(W / 2 + Math.cos(a) * q, 470 + Math.sin(a) * q - 60 * k, 13 + 26 * k, 13 + 26 * k));
    }
    fillAll(ctx, css([12, 10, 46]), 0.34 * seg(t, 2.15, 2.6));
  }
};

/* ───────────── 7. GÖZLER ───────────── */
export const eyesWide: Draw = (ctx, t, _d, T) => {
  const k = seg(t, 0, 1.1);
  ctx.fillStyle = css([lerp(150, 26, k), lerp(86, 26, k), lerp(140, 84, k)]);
  ctx.fillRect(0, 0, W, H);
  const tt = twos(t);
  const s = 3.9 + 0.1 * t;
  const [sx, sy] = shake(t, 2 * k);
  drawEla(ctx, {
    x: W / 2 + sx, y: H / 2 - 44 * s + sy, s, t: tt, light: mixLight(LIGHT.dusk, LIGHT.night, k),
    yaw: -0.05, iris: lerp(1, 0.76, outElastic(clamp((t - 0.25) / 0.8))) + 0.012 * noise(t * 20, 4), open: tt > 0.5 && tt < 0.62 ? 0 : 1.07,
    brow: 0.95 * seg(t, 0.2, 0.6), tilt: -0.35, look: [0, -0.35], refl: 1 - seg(t, 0.05, 0.25), blush: 0.1, wind: 0.12, ...say(T, 'flat'),
  });
};

/* ───────────── 8. HEPSİ SÖNÜYOR ───────────── */
const LAST: Pt = [1250, 246];
export const starsGoOut: Draw = (ctx, t) => {
  const [sx, sy] = shake(t, 1.5 * seg(t, 1, 5));
  ctx.save();
  cam(ctx, W / 2 - sx, H / 2 - 24 * smooth(t / 6.4) - sy, 1.03 + t * 0.006);
  const fr = (x: number, y: number) => 1.0 + 3.7 * clamp(Math.hypot(x - 100, y - 40) / 1900);
  nightWorld(ctx, t, {
    far: -420,
    near: 1420,
    behind: () => {
      milky(ctx, 0.85 * (1 - seg(t, 1.0, 4.4)), -60, -160, W * 1.08, H);
      stars(ctx, t, {
        seed: 12, n: 540, h: 640,
        alive: (x, y, i) => {
          const td = fr(x, y) + hash(i) * 0.55;
          if (t < td - 0.16) return 1;
          if (t < td) return 1.7;
          return 1 - clamp((t - td) / 0.1);
        },
      });
    },
  });
  const a = 0.9 + 0.1 * Math.sin(t * 7);
  const q = seg(t, 4.6, 5.4);
  glow(ctx, LAST[0], LAST[1], 90 + 120 * q, [255, 236, 190], 0.7 * a);
  glint(ctx, LAST[0], LAST[1], (40 + 50 * q) * a, 'rgba(255,250,232,.95)', 0.07);
  ctx.fillStyle = '#fffdf2';
  ctx.fill(ell(LAST[0], LAST[1], 5 + 2 * q, 5 + 2 * q));
  tileRoof(ctx, 'night', -30, 900);
  chimney(ctx, 1290, 930, 0.9, 'night');
  const tt = twos(t);
  drawElaBack(ctx, { x: 560, y: 742, s: 0.31, t: tt, light: LIGHT.night, wind: 0.5, pose: 'sit', tilt: 0.1 });
  drawSimit(ctx, { x: 694, y: 842, s: 0.38, t: tt, light: LIGHT.night, view: 'back', tilt: 0.1 });
  ctx.restore();
};

/* ───────────── 9. DÜŞEN YILDIZ ───────────── */
export const fallingStar: Draw = (ctx, t) => {
  if (t < 1.9) {
    // titreyen son yıldız
    ctx.fillStyle = vgrad(ctx, 0, H, [
      [0, '#05071f'],
      [1, '#1d1c56'],
    ]);
    ctx.fillRect(0, 0, W, H);
    const j = seg(t, 0.3, 1.7);
    const x = W / 2 + noise(t * 34, 1) * 26 * j;
    const y = 480 + noise(t * 34, 2) * 20 * j + 30 * inCubic(clamp((t - 1.5) / 0.4)) * 14;
    rays(ctx, x, y, 700, t, [255, 226, 160], 0.13, 12);
    drawZerreGhost(ctx, x, y, 1 + 0.1 * Math.sin(t * 30) * j);
  } else if (t < 3.9) {
    const u = t - 1.9;
    const k = clamp(u / 1.75);
    const e = k ** 1.7;
    const at = (q: number): Pt => [lerp(1500, 330, q), lerp(90, 640, q ** 1.25)];
    const p = at(e);
    ctx.save();
    cam(ctx, W / 2 + (p[0] - W / 2) * 0.12, H / 2 + (p[1] - H / 2) * 0.05, 1.07);
    const flash = clamp(1 - Math.abs(k - 0.98) * 6);
    nightWorld(ctx, t, {
      far: -420,
      near: 1330,
      shines: [{ x: p[0], w: 150 + 260 * e, c: [255, 220, 150], a: 0.7 * e }],
      behind: () => {
        glow(ctx, p[0], p[1], 760, [255, 196, 120], 0.4);
        const c = layer('night-cl', W, 700, (g) => {
          cumulus(g, 420, 560, 900, 230, 21, CLOUD.night, [0.3, -0.5]);
          cumulus(g, 1280, 420, 720, 210, 25, CLOUD.night, [-0.3, -0.5]);
        }, 0.7);
        blit(ctx, c, 0, 0, W, 700, 0.9);
      },
    });
    const pts: Pt[] = [];
    for (let i = 0; i <= 8; i++) pts.push(at(lerp(Math.max(0, e - 0.5), e, i / 8)));
    comet(ctx, pts, 19);
    ctx.restore();
    fillAll(ctx, '#fff4d8', flash * 0.5);
  } else {
    // çatının üstünden geçiyor
    const u = t - 3.9;
    const k = clamp(u / 1.0);
    const e = k ** 2;
    const boom = u - 1.0;
    const [sx, sy] = shake(t, 5 + (boom > 0 ? 30 * (1 - clamp(boom / 1.2)) : 8 * k));
    ctx.save();
    cam(ctx, W / 2 + sx, H / 2 + sy, 1.05);
    nightWorld(ctx, t, { far: -230, near: 1230 });
    const p: Pt = [lerp(420, 1500, e), lerp(-60, 1000, e ** 1.3)];
    glow(ctx, p[0], p[1], 900, [255, 206, 130], 0.6 * k);
    if (boom < 0) comet(ctx, [[lerp(420, 1500, e * 0.35) - 240 * k, lerp(-60, 1000, (e * 0.35) ** 1.3) - 260 * k], [lerp(420, 1500, e * 0.7), lerp(-60, 1000, (e * 0.7) ** 1.3)], p], 12 + 36 * e);
    tileRoof(ctx, 'night', 0, 850);
    antenna(ctx, 470, 874, 1.05, '#120d2e');
    chimney(ctx, 270, 884, 1.42, 'night');
    const tt = twos(t);
    const L = mixLight(LIGHT.night, LIGHT.star, k);
    drawElaBack(ctx, { x: 1090, y: 560, s: 0.56, t: tt, light: { ...L, side: 1 }, wind: 0.5 + k * 0.5, pose: 'sit', tilt: lerp(-0.1, 0.2, e) });
    drawSimit(ctx, { x: 1332, y: 742 - (boom > 0 ? 30 * Math.sin(Math.PI * clamp(boom / 0.35)) : 0), s: 0.68, t: tt, light: L, view: 'back', tilt: lerp(-0.1, 0.25, e) });
    if (boom > 0) {
      rays(ctx, 1560, 1010, 1500, t, [255, 236, 180], 0.6 * (1 - clamp(boom / 1.4)), 18);
      ring(ctx, 1560, 1010, 1500 * outCubic(clamp(boom / 0.8)), 26, [255, 240, 200], 0.8 * (1 - clamp(boom / 0.8)), 0.5);
      scatter(ctx, 1560, 960, boom / 1.4, { n: 60, R: 900, c: [[255, 236, 180], [255, 190, 110]], size: 17, g: 240 });
    }
    ctx.restore();
    if (boom > 0) fillAll(ctx, '#fffaf0', Math.max(1 - boom / 0.55, seg(t, 5.9, 6.4) * 0.9));
  }
};
function drawZerreGhost(ctx: Ctx, x: number, y: number, s: number) {
  glow(ctx, x, y, 460 * s, [255, 220, 150], 0.7);
  glint(ctx, x, y, 420 * s, 'rgba(255,250,232,.8)', 0.035);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#fffbe6';
  ctx.fill(star(0, 0, 62, 29));
  ctx.restore();
}

/* ───────────── 10. SAKSIDAKİ YILDIZ ───────────── */
export const potCrash: Draw = (ctx, t, _d, T) => {
  const [sx, sy] = shake(t, 7 * (1 - seg(t, 0, 0.8)));
  ctx.save();
  cam(ctx, W / 2 + sx + 30 * seg(t, 2.6, 4.6), H / 2 + sy, 1 + 0.05 * smooth(t / 6.4));
  blurNight(ctx, 1.1, 0, -60);
  bokeh(ctx, t, 16, 14, 380, 640, 0.42);
  terrace(ctx, 'night', 690);
  flowerPot(ctx, 330, 800, 1.3, 'night', 0, twos(t));
  const sneeze = T >= 69.75;
  const zt = twos(t);
  const pop = outElastic(clamp((t - 1.3) / 0.9));
  const zy = lerp(846, 742, pop) + Math.sin(zt * 3) * 5;
  const lt = lip('zerre', T).mo;
  glow(ctx, 880, 860, 620, [255, 206, 120], 0.5 * seg(t, 0.1, 0.8), 'lighter');
  flowerPot(ctx, 880, 890, 1.5, 'night', 1);
  drawZerre(ctx, {
    x: 880 + (sneeze ? noise(t * 40, 2) * 8 : 0), y: zy, s: 1.35, t: zt,
    mood: sneeze ? 'sneeze' : t < 1.9 ? 'weak' : t < 3.4 ? 'sad' : T > 69 ? 'sneeze' : 'wow',
    talk: t < 3.4 ? lt : 0, rot: t < 1.3 ? 0.5 : Math.sin(zt * 2) * 0.1 + (T > 69 && !sneeze ? -0.25 : 0),
    squash: 0.14 * Math.sin(pop * 9) * (1 - pop), glow: 0.9, look: t > 3.4 ? [0.8, -0.2] : [0, 0],
  });
  // kedi: koklaya koklaya
  const step = [0, 0.35, 0.35, 0.7, 0.7, 1][clamp(Math.floor((t - 3.1) * 4), 0, 5)];
  const cx = lerp(2200, 1210, step * seg(t, 3.0, 4.5)) + (sneeze ? 130 * outBack(clamp((T - 69.75) / 0.25)) : 0);
  if (t > 3)
    drawSimit(ctx, {
      x: cx, y: 730 + (sneeze ? -36 : Math.sin(zt * 9) * 4), s: 1.9, t: zt, light: LIGHT.star, view: 'front',
      mood: sneeze ? 'panic' : 'curious', look: [-0.8, 0.2], tilt: sneeze ? 0.16 : -0.14,
    });
  if (sneeze) {
    const k = (T - 69.75) / 0.9;
    ring(ctx, 880, zy, 620 * outCubic(clamp(k)), 12, [255, 236, 180], 0.8 * (1 - clamp(k)));
    scatter(ctx, 940, zy, k, { n: 80, R: 760, c: [[255, 240, 190], [255, 200, 120], [255, 255, 255]], size: 16 });
  }
  // toz bulutu
  for (let i = 0; i < 16; i++) {
    const k = clamp((t - i * 0.02) / 1.9);
    if (k >= 1) continue;
    const a = Math.PI + hash(i) * Math.PI;
    const q = 120 + 460 * outCubic(k) * (0.4 + 0.6 * hash(i + 3));
    ctx.fillStyle = css([132, 116, 176], 0.42 * (1 - k));
    ctx.fill(ell(880 + Math.cos(a) * q, 880 + Math.sin(a) * q * 0.5, 60 + 110 * k, 50 + 90 * k));
  }
  motes(ctx, t, { seed: 31, n: 26, a: 0.8, up: 36, y0: 380, y1: 940, x0: 520, x1: 1300 });
  ctx.restore();
};

/* ───────────── 11. GERÇEK BİR YILDIZ MISIN? ───────────── */
export const elaWonder: Draw = (ctx, t, d, T) => {
  blurNight(ctx, 1.14 + t * 0.005, t * 5);
  bokeh(ctx, t, 26, 22, 360, 760, 0.55, t * 4);
  const tt = twos(t);
  drawEla(ctx, {
    x: 960, y: 510 - t * 3, s: 1.36 + 0.03 * smooth(t / d), t: tt, light: LIGHT.star,
    yaw: 0.1 + 0.04 * Math.sin(tt * 0.8), pitch: -0.13, roll: 0.05 * seg(t, 0.8, 1.6), look: [0.05, 0.55], refl: 1, under: 1,
    open: blinkAt(tt, [0.5, 2.9]) * 1.04, brow: 0.7, tilt: -0.25, blush: 0.6, wind: 0.16, ...say(T, t > 4 ? 'smile' : 'o'),
    ...(t < 0.7 ? { mo: 0.25 } : {}),
  });
  glow(ctx, 960, 1160, 720, [255, 214, 130], 0.75);
  motes(ctx, t, { seed: 41, n: 46, a: 0.85, up: 90, size: 7 });
};

/* ───────────── 12. ZERRE ANLATIYOR ───────────── */
export const zerreTells: Draw = (ctx, t, _d, T) => {
  const mem = seg(t, 2.9, 3.9);
  blurNight(ctx, 1.25, -t * 6);
  bokeh(ctx, t, 36, 18, 300, 800, 0.4);
  if (mem > 0) {
    // anı: yıldızları yutan karanlık
    dreadSky(ctx, t, mem);
    const pull = t - 2.9;
    drawKaralti(ctx, { x: 1240, y: 1190, s: 0.98, t: twos(t), eye: seg(t, 3.7, 4.1), rage: 0.2, stars: 0.5 + 0.5 * seg(t, 4, 6), alpha: mem, look: [-0.4, 0.2] });
    ctx.save();
    ctx.globalAlpha = mem;
    for (let i = 0; i < 46; i++) {
      const u = (pull * 0.34 + hash(i)) % 1;
      const a = hash(i + 5) * TAU + u * 2.6;
      const r = 1150 * (1 - u) ** 1.2 + 26;
      const x = 1240 + Math.cos(a) * r;
      const y = 830 + Math.sin(a) * r * 0.62;
      const s = 15 * (1 - u * 0.6);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + t);
      ctx.fillStyle = `rgba(255,236,176,${0.95 * Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.1))})`;
      ctx.fill(star(0, 0, s, s * 0.46));
      ctx.restore();
      glow(ctx, x, y, s * 4, [255, 220, 150], 0.3);
    }
    ctx.restore();
  }
  const zt = twos(t);
  drawZerre(ctx, {
    x: lerp(960, 520, mem), y: 500 + Math.sin(zt * 2.2) * 14 + 40 * mem, s: lerp(3.1, 2.1, mem), t: zt,
    mood: mem > 0.3 ? 'sad' : 'calm', talk: lip('zerre', T).mo, look: mem > 0.3 ? [0.5, 0.1] : [0, 0], glow: lerp(0.75, 0.5, mem),
    blink: blinkAt(zt, [1.4, 4.6]) < 1,
  });
};

/* ───────────── 13. FENERE GÖTÜR ───────────── */
export const thePlan: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  if (t < 4.3 || t >= 6.75) {
    const near = t >= 6.75;
    blurNight(ctx, near ? 1.4 : 1.12, near ? 60 : 0);
    bokeh(ctx, t, 26, 22, 320, 760, 0.5, t * 4);
    if (near) focusLines(ctx, t, { a: 0.16 * seg(t, 6.9, 7.2), inner: 620, color: '#ffe9b0' });
    const y = near ? 520 : 392;
    const s = near ? 1.5 : 1.12;
    const nod = near ? 0 : 8 * Math.max(0, Math.sin(tt * 2.4));
    drawEla(ctx, {
      x: near ? 900 : 960, y: y + nod * 0.4, s, t: tt, light: LIGHT.star, yaw: near ? 0.2 : 0.02, pitch: near ? 0.04 : -0.16 - nod * 0.004,
      look: near ? [0.2, 0] : [0, 0.6], refl: near ? 0.6 : 1, under: near ? 0.5 : 0.9, open: blinkAt(tt, [1.2, 3.1]), brow: near ? -0.1 : 0.4,
      tilt: near ? 0.75 : -0.2, blush: 0.4, wind: near ? 0.5 : 0.18, hands: !near, ...say(T, near ? 'smile' : 'flat', true),
      behind: (c) => drawSimit(c, { x: 214, y: 120, s: 0.94, t: tt, light: LIGHT.star, view: 'head', mood: near ? 'calm' : 'curious', look: near ? [0, 0] : [-0.7, 0.7], tilt: 0.1, paws: true }),
    });
    if (!near) {
      const hop = Math.abs(Math.sin(tt * 5)) * 10;
      drawZerre(ctx, { x: 960, y: 740 - hop, s: 0.86, t: tt, mood: T > 85.8 ? 'brave' : T > 84 ? 'brave' : 'calm', talk: lip('zerre', T).mo, glow: 1, look: [0, -0.3] });
    }
    motes(ctx, t, { seed: 51, n: 34, a: 0.8, up: 60, size: 6 });
  } else {
    // uzakta Kız Kulesi
    const u = t - 4.3;
    ctx.save();
    cam(ctx, 980, 600, 1 + 0.09 * smooth(u / 2.4));
    skyNight(ctx, W, H, 700, 0.6);
    farShore(ctx, 'night', -700, 60);
    farLights(ctx, -700, 60, 0.8);
    sea(ctx, t, { y0: 700, top: '#272b72', mid: '#141850', bot: '#070925', wave: [160, 176, 240], wa: 0.32, shines: [{ x: 380, w: 260, c: [255, 214, 140], a: 0.4 }] });
    kizKulesi(ctx, 1060, 760, 1.14, 'night', 0, t);
    ctx.restore();
    glow(ctx, 160, 1010, 780, [255, 206, 120], 0.75);
    // düş: yanan fener
    const dream = win(u, 0.7, 1.2, 1.9, 2.4);
    glow(ctx, 1060, 380, 260, [255, 226, 150], 0.35 * dream);
    motes(ctx, t, { seed: 61, n: 22, a: 0.7, up: 40, x1: 700, y0: 500 });
  }
};

/* ───────────── 14. KARALTI UYANIYOR ───────────── */
export const karaltiRises: Draw = (ctx, t, d, T) => {
  const rise = outCubic(clamp((t - 2.9) / 3.3));
  const [sx, sy] = shake(t, 2 + 7 * seg(t, 2.6, 5) * (1 - 0.6 * seg(t, 7, d)));
  ctx.save();
  cam(ctx, W / 2 + sx, H / 2 + sy + 20 * rise - 30, 1.03 + 0.07 * smooth(t / d));
  const out = (a: number) => (u: number) => {
    const q = t - a - u * 2.3;
    if (q < 0) return 1;
    if (q < 0.3) return Math.sin(q * 90) > 0 ? 0.7 : 0.15;
    return 0;
  };
  const dead = seg(t, 1.2, 4.2);
  const tt = twos(t);
  nightWorld(ctx, t, {
    far: -340,
    near: 1310,
    farA: out(0.5),
    nearA: out(1.9),
    dead,
    behind: () => {
      dreadSky(ctx, t, seg(t, 1.5, 4.4) * 0.94);
      drawKaralti(ctx, {
        x: 830, y: lerp(1500, 716, rise) + Math.sin(t * 0.9) * 8, s: 0.6, t: tt, eye: seg(t, 4.95, 5.2) * (tt > 7.4 && tt < 7.55 ? 0.1 : 1), rage: 0.15 + 0.35 * seg(t, 5, 7),
        stars: 0.9 * seg(t, 3.6, 6), look: [0.1 + 0.25 * Math.sin(t * 0.8), 0.3], mouth: T > 95 && T < 98 ? 0.35 + 0.65 * lip('karalti', T).mo : 0,
      });
    },
  });
  tileRoof(ctx, 'dead', -40, 936);
  chimney(ctx, 1500, 968, 1.1, 'dead');
  dish(ctx, 1180, 952, 1.1, 'dead');
  // çatıda küçücük üçlü
  drawZerre(ctx, { x: 462, y: 838 + Math.sin(tt * 3) * 4, s: 0.32, t: tt, mood: 'wow', glow: 0.8 });
  drawElaBack(ctx, { x: 380, y: 744, s: 0.235, t: tt, light: LIGHT.dread, wind: 0.5 + 0.4 * seg(t, 3, 5), pose: 'stand' });
  drawSimit(ctx, { x: 292, y: 906, s: 0.33, t: tt, light: LIGHT.dread, view: 'back' });
  ctx.restore();
  // mor şimşek
  fillAll(ctx, '#d9c6ff', bolt(t - 4.95) * 0.62);
};

/* ───────────── 15. KOŞ! ───────────── */
export const eyesRun: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  if (t < 1.55) {
    ctx.fillStyle = '#0d0826';
    ctx.fillRect(0, 0, W, H);
    const s = 4.1 + t * 0.12;
    const [sx, sy] = shake(t, 4);
    const x = W / 2 + sx;
    const y = H / 2 - 44 * s + sy;
    drawEla(ctx, { x, y, s, t: tt, light: LIGHT.dread, iris: 0.7 + 0.03 * noise(t * 26, 3), open: 1.1, brow: 0.8, tilt: -0.75, look: [0, -0.2], wind: 0.3, blush: 0 });
    // gözbebeğinde Karaltı
    for (const sd of [-1, 1]) {
      ctx.save();
      ctx.translate(x + sd * 64 * s, y + 36 * s - 6);
      ctx.scale(0.052 * s, 0.052 * s);
      ctx.globalAlpha = seg(t, 0.15, 0.6) * 0.95;
      for (const e of [-1, 1]) {
        glow(ctx, e * 100, 0, 170, [200, 180, 255], 0.8);
        ctx.save();
        ctx.scale(e, 1);
        ctx.rotate(0.3);
        ctx.fillStyle = '#fff';
        ctx.fill(blob([[38, 14], [96, -34], [168, -22], [112, 34]]));
        ctx.restore();
      }
      ctx.restore();
    }
  } else {
    const u = t - 1.55;
    dreadSky(ctx, t);
    focusLines(ctx, t, { inner: 560, a: 0.5, color: '#c9b4ff' });
    const [sx, sy] = shake(t, 5);
    drawEla(ctx, {
      x: 940 + sx, y: 510 + sy, s: lerp(1.75, 1.46, outCubic(clamp(u / 0.25))), t: tt, light: { ...LIGHT.star, side: 1 }, yaw: 0.34, pitch: 0.04, roll: -0.05,
      open: 1.04, iris: 0.92, brow: -0.2, tilt: 0.95, look: [0.5, 0], wind: -0.85, blush: 0.15, refl: 0.5, ...say(T, 'grit', true),
      behind: (c) => drawSimit(c, { x: -214, y: 110, s: 0.94, t: tt, light: LIGHT.star, view: 'head', mood: 'panic', look: [-0.5, -0.3], tilt: -0.1, paws: true }),
    });
  }
};
