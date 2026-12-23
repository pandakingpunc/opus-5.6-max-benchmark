/** İkinci yarı: kovalamaca → sıçrayış → Kız Kulesi → karanlığın içi → fener → ev. */
import {
  type Ctx,
  type Light,
  type Pt,
  type RGB,
  H,
  LIGHT,
  TAU,
  W,
  blit,
  blob,
  cel,
  clamp,
  css,
  ell,
  fillAll,
  glint,
  glow,
  group,
  hash,
  inCubic,
  ink,
  inOut,
  layer,
  lerp,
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
import { drawEla } from './ela';
import { FALL, KNEEL, LEAP, STAND, drawElaBack, drawElaFar, drawElaSide, mixPose, runPose, solveSide } from './elaBody';
import { drawKaralti, drawMini, drawSimit, drawZerre, tendril } from './cast';
import { bolt, cam, comet, dashLines, focusLines, impact, lettering, motes, rays, ring, scatter, shake, shield, text } from './fx';
import { type Draw, blinkAt, dreadSky, grandpa, nightWorld, say } from './scenes1';
import { lip } from './script';
import { CLOUD, GAPS, STRIP, antenna, chimney, cumulus, farShore, kizKulesi, midStrip, milky, roofStrip, sea, skyNight, stars, tileRoof } from './world';

const NIGHTSTAR: Light = { ...mixLight(LIGHT.night, LIGHT.star, 0.45), side: 1 };

function moon(ctx: Ctx, x: number, y: number, r: number, a = 1) {
  glow(ctx, x, y, r * 2.7, [198, 186, 255], 0.42 * a);
  const c = layer('moon', 800, 800, (g) => {
    g.fillStyle = '#f3ecff';
    g.fill(ell(400, 400, 390, 390));
    g.save();
    g.clip(ell(400, 400, 390, 390));
    const q = g.createRadialGradient(280, 260, 60, 400, 400, 420);
    q.addColorStop(0, 'rgba(255,255,255,0)');
    q.addColorStop(0.7, 'rgba(190,176,236,.35)');
    q.addColorStop(1, 'rgba(140,122,210,.75)');
    g.fillStyle = q;
    g.fillRect(0, 0, 800, 800);
    for (const [mx, my, mr] of [[270, 300, 92], [400, 210, 60], [520, 330, 110], [360, 480, 76], [560, 520, 64], [230, 470, 44], [450, 610, 52], [630, 400, 40]]) {
      g.fillStyle = 'rgba(178,162,226,.42)';
      g.fill(ell(mx, my, mr, mr * 0.9));
      g.fillStyle = 'rgba(214,202,248,.5)';
      g.fill(ell(mx + 8, my + 8, mr * 0.8, mr * 0.7));
    }
    g.restore();
  });
  blit(ctx, c, x - r, y - r, r * 2, r * 2, a);
}

const hoodCat = (light: Light, t: number, mood: 'panic' | 'calm' | 'happy' = 'panic') => (c: Ctx) =>
  drawSimit(c, { x: -50, y: -40 + Math.sin(t * 20) * 1.5, s: 0.42, t, light, view: 'head', mood, look: [-0.8, 0], tilt: -0.1, paws: true });

/* ───────────── 16 & 18. ÇATILARDA ───────────── */
function chase(ctx: Ctx, t: number, T: number, o: { v: number; ex: number; s: number; tilt: number; near: number; end?: number; t0: number }) {
  const scroll = o.t0 + t * o.v;
  const tt = twos(t);
  const gy = 806;
  const endX = o.end !== undefined ? o.ex + 70 + (o.end - t) * o.v : 1e6;
  const jump = o.end !== undefined ? clamp((t - o.end + 0.12) / 0.9) : 0;
  const [sx, sy] = shake(t, 4);
  ctx.save();
  cam(ctx, W / 2 + sx, H / 2 + sy, 1.09, o.tilt);
  dreadSky(ctx, t);
  moon(ctx, 1560, 250, 92, 0.9);
  // peşlerindeki gölge
  drawKaralti(ctx, { x: 250 + o.near * 190 + Math.sin(t * 0.8) * 40, y: 900, s: 0.66 + o.near * 0.24, t: tt, eye: 1, rage: 0.85, look: [0.9, 0.35], stars: 0.6, mouth: 0.4 + 0.3 * Math.sin(t * 5) });
  if (endX < W + 600) {
    sea(ctx, t, { y0: 640, top: '#2a2560', bot: '#0a0826', wave: [170, 150, 240], wa: 0.3, n: 120, x0: Math.max(-200, endX - 200) });
    kizKulesi(ctx, 1500 + Math.max(0, endX - o.ex) * 0.12, 672, 0.56, 'dead', 0, t);
  }
  ctx.save();
  if (endX < 1e5) {
    ctx.beginPath();
    ctx.rect(-400, -200, endX + 330 + 400, 1600);
    ctx.clip();
  }
  midStrip(ctx, scroll * 0.3, 560, 'dead');
  ctx.restore();
  // uzanan kollar
  for (let i = 0; i < 5; i++) {
    const r = 0.5 + 0.5 * Math.sin(t * (1.5 + 0.3 * i) + i * 1.9);
    const reach = lerp(120, o.ex - 230 + o.near * 60, 0.35 + 0.65 * r);
    tendril(ctx, [-160, 380 + i * 110], [reach, lerp(430, 760, hash(i + 3)) + Math.sin(t * 4 + i) * 40], t, i, 64 + 26 * o.near, 60);
  }
  ctx.save();
  if (endX < 1e5) {
    ctx.beginPath();
    ctx.rect(-400, -200, endX + 400, 1700);
    ctx.clip();
  }
  roofStrip(ctx, scroll, gy + 8, 'dead');
  ctx.restore();
  if (o.near > 0.4) {
    // parçalanan kiremitler
    for (let i = 0; i < 26; i++) {
      const u = (t * 1.25 + hash(i)) % 1;
      const px = o.ex - 330 - 60 * hash(i + 2) - u * (420 + 420 * hash(i + 6));
      const py = gy - Math.sin(Math.PI * u) * (130 + 330 * hash(i + 9)) + u * 90;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(u * 14 + i);
      const k = 13 + 22 * hash(i + 12);
      cel(ctx, poly([[-k, -k * 0.5], [k * 0.8, -k * 0.7], [k, k * 0.5], [-k * 0.6, k * 0.7]]), '#3d2a5e', '#0a0720', 3);
      ctx.restore();
    }
  }
  dashLines(ctx, t, { n: 26, a: 0.2 + 0.12 * o.near, y0: 80, y1: 760 });

  // koşu + boşluk atlamaları
  const pos = (((scroll + o.ex) % STRIP) + STRIP) % STRIP;
  let hop = jump;
  for (const [g0, g1] of GAPS) {
    const k = (pos - (g0 - 150)) / (g1 - g0 + 300);
    if (k > 0 && k < 1) hop = Math.max(hop, k);
  }
  let pose = runPose(tt * (1.45 + o.near * 0.25));
  const lift = Math.sin(Math.PI * hop);
  if (hop > 0) {
    pose = mixPose(pose, LEAP, smooth(clamp(lift * 2.2)));
    pose.air = (o.end !== undefined && jump > 0 ? 190 * smooth(jump) : 105 * lift) / o.s;
  }
  // ayak tozu
  for (let i = 0; i < 6; i++) {
    const st = Math.floor(tt * 3) / 3 - i / 3;
    const age = t - st;
    if (age < 0 || age > 0.9 || hop > 0.05) continue;
    ctx.fillStyle = css([150, 134, 200], 0.34 * (1 - age / 0.9));
    ctx.fill(ell(o.ex - 20 - age * o.v * 0.8, gy - 8 - age * 26, 16 + age * 42, 9 + age * 24));
  }
  const zx = o.ex + 250 + Math.sin(t * 2.3) * 26;
  const zy = 392 + Math.sin(t * 3.1) * 26;
  glow(ctx, zx, zy, 620, [255, 206, 130], 0.42);
  const m = lip('ela', T);
  drawElaSide(ctx, { x: o.ex, y: gy, s: o.s, t: tt, light: NIGHTSTAR, pose, wind: -0.95, mouth: Math.max(m.mo, 0.3), hood: hoodCat(NIGHTSTAR, tt) });
  const tail: Pt[] = [];
  for (let i = 0; i <= 5; i++) tail.push([zx - 260 + i * 52, 392 + Math.sin((t - (5 - i) * 0.07) * 3.1) * 26]);
  comet(ctx, tail, 11, 0.7);
  drawZerre(ctx, { x: zx, y: zy, s: 0.68, t: tt, mood: T > 118 ? 'wow' : 'brave', talk: lip('zerre', T).mo, rot: 0.22, glow: 0.8, look: T > 104 && T < 106 ? [-0.8, 0] : [0.6, 0.1] });
  // kameranın önünden geçenler
  const fg = W + 500 - ((t * o.v * 2.3 + 900) % 5200);
  ctx.save();
  ctx.translate(fg, 1130);
  ctx.scale(3.1, 3.1);
  chimney(ctx, 0, 0, 1, 'dead');
  antenna(ctx, 210, 0, 1, '#070514');
  ctx.restore();
  ctx.restore();
}
export const chaseA: Draw = (ctx, t, _d, T) => {
  chase(ctx, t, T, { v: 800, ex: 900 + 60 * Math.sin(t * 0.6), s: 1.02, tilt: -0.02, near: 0.12 + 0.03 * t, t0: 300 });
};
export const chaseB: Draw = (ctx, t, _d, T) => chase(ctx, t, T, { v: 940, ex: 860, s: 1.18, tilt: 0.055, near: 0.75, end: 3.95, t0: 5200 });

/* ───────────── 17. ÖNDEN KOŞU ───────────── */
export const chaseFront: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  const [sx, sy] = shake(t, 6);
  dreadSky(ctx, t * 3);
  const cat = T >= 114.45 && T < 116.55;
  drawKaralti(ctx, { x: 960 + sx * 2, y: 1330 - (cat ? 0 : t * 12), s: 1.3 + t * 0.03, t: tt, eye: 1, rage: 1, look: [0, 0.45], stars: 0.8, mouth: 0.7 + 0.3 * Math.sin(t * 6) });
  if (cat) {
    fillAll(ctx, css([30, 16, 70]), 0.35);
    focusLines(ctx, t, { inner: 520, a: 0.9, color: '#ffe6c4', n: 110, y: 560 });
    const z = 3.5 + 0.5 * outBack(clamp((T - 114.45) / 0.25));
    drawSimit(ctx, { x: 960 + noise(t * 40, 1) * 9, y: 545 + noise(t * 40, 2) * 9, s: z, t: tt, light: { ...LIGHT.star, side: -1 }, view: 'head', mood: 'panic', look: [0, 0.2], tilt: Math.sin(tt * 26) * 0.05, paws: true });
    return;
  }
  focusLines(ctx, t, { inner: 600, a: 0.42, color: '#cbb8ff' });
  const b = Math.abs(Math.sin(tt * 9.6));
  const m = say(T, 'grit', true);
  drawEla(ctx, {
    x: 930 + sx + Math.sin(tt * 9.6) * 14, y: 560 - b * 40 + sy, s: 1.3, t: tt, light: { ...LIGHT.star, side: 1 }, yaw: 0.14, roll: Math.sin(tt * 9.6) * 0.035,
    open: 1, brow: -0.05, tilt: 0.7, look: [0.2, 0.1], wind: -0.8, lift: 0.22 + 0.2 * b, blush: 0.4, refl: 0.4, ...m,
    behind: (c) => drawSimit(c, { x: 214, y: 100 + b * 12, s: 0.98, t: tt, light: LIGHT.star, view: 'head', mood: 'panic', look: [0.6, -0.4], tilt: 0.12, paws: true }),
  });
  glow(ctx, 1500, 380, 520, [255, 210, 130], 0.5);
  drawZerre(ctx, { x: 1440 + Math.sin(t * 5) * 20, y: 420 + Math.cos(t * 6) * 22, s: 1.25, t: tt, mood: 'brave', rot: -0.2, glow: 0.9 });
};

/* ───────────── 19. SIÇRAYIŞ ───────────── */
export const leap: Draw = (ctx, t, _d, T) => {
  const slow = twos(t * 0.42 + 2, 12);
  const face = T >= 124.7 && T < 126.55;
  if (face) {
    const u = T - 124.7;
    skyNight(ctx, W, H, 1000, 0.7);
    moon(ctx, 1480, -60 - u * 90, 360, 0.9);
    for (let i = 0; i < 30; i++) {
      const x = hash(i) * W;
      const y = H + 300 - ((t * (900 + 900 * hash(i + 4)) + hash(i + 8) * 2000) % (H + 700));
      ink(ctx, [[x, y], [x, y + 130], [x, y + 260 + 200 * hash(i)]], (q) => 1 + 3 * (1 - q), css([214, 206, 255], 0.3), 2);
    }
    glow(ctx, 1500, 900, 900, [255, 212, 140], 0.6);
    const tt = twos(t * 0.8);
    drawEla(ctx, {
      x: 920, y: 540 + Math.sin(t) * 6, s: 1.44, t: tt, light: { ...LIGHT.star, side: 1 }, yaw: 0.24, pitch: -0.04, roll: -0.12, open: u < 0.22 ? 0 : 1, smile: u < 0.22 ? 0.4 : 0,
      brow: 0.1, tilt: 0.3, look: [0.5, 0.2], lift: 1.05, wind: -0.36, refl: 1, blush: 0.5, ...say(T, 'smile', true),
      behind: (c) => drawSimit(c, { x: -214, y: 92, s: 0.94, t: tt, light: LIGHT.star, view: 'head', mood: 'panic', look: [0, 0.8], tilt: -0.16, paws: true }),
    });
    motes(ctx, t, { seed: 71, n: 40, a: 0.9, up: 420, size: 7 });
    return;
  }
  const k = clamp(t / 3.1);
  const fall = clamp((t - 4.95) / 1.45);
  const camY = 540 + 760 * inCubic(fall) + 30 * k;
  ctx.save();
  cam(ctx, W / 2 + lerp(-40, 40, k), camY, 1.02 + 0.05 * k);
  ctx.fillStyle = vgrad(ctx, -300, 2300, [
    [0, '#070720'],
    [0.32, '#1a1a56'],
    [0.5, '#40317e'],
    [0.62, '#241f5c'],
    [1, '#08081f'],
  ]);
  ctx.fillRect(-400, -500, W + 800, 3200);
  moon(ctx, 1040, 470, 372);
  const c = layer('leap-cl', W + 600, 900, (g) => {
    cumulus(g, 420, 780, 1050, 250, 61, CLOUD.night, [0.5, -0.5]);
    cumulus(g, 1800, 840, 1200, 290, 65, CLOUD.night, [-0.5, -0.5]);
    cumulus(g, 1130, 880, 900, 170, 69, CLOUD.night, [0, -0.5]);
  }, 0.8);
  blit(ctx, c, -300 - t * 14, 170, W + 600, 900);
  // aşağıda deniz
  sea(ctx, t * 0.5, { y0: 1180, y1: 2500, top: '#2a2a72', bot: '#070720', wave: [170, 176, 250], wa: 0.3, x0: -300, x1: W + 300, shines: [{ x: 1040, w: 420, c: [214, 200, 255], a: 0.5 }] });
  // yetişemeyen kollar
  for (let i = 0; i < 5; i++) {
    const r = outCubic(clamp(t / 2.2)) - 0.35 * seg(t, 3, 5);
    tendril(ctx, [-200, 1180 - i * 60], [lerp(-100, 520 + 60 * i, r), 1000 - i * 92 + Math.sin(t * 2 + i) * 20], t * 0.5, i + 4, 92, 70);
  }
  const ex = fall > 0 ? lerp(1010, 1130, fall) : lerp(560, 1010, outCubic(k) * 0.55 + k * 0.45);
  const ey = fall > 0 ? 700 + 840 * inCubic(fall) : 760 - 190 * Math.sin(Math.PI * (0.18 + 0.5 * k)) + 60 * k * k;
  const pose = mixPose(LEAP, FALL, smooth(clamp((t - 2.2) / 0.9)));
  const L = mixLight(LIGHT.night, LIGHT.star, 0.35 + 0.5 * fall);
  const o = { x: ex, y: ey + 160, s: 1.12, pose };
  drawElaSide(ctx, { ...o, t: slow, light: { ...L, side: 1 }, wind: -0.95, mouth: 0.4, hood: hoodCat(L, slow) });
  const zx = ex + 236;
  const zy = ey - 280 + Math.sin(t * 2) * 10;
  drawZerre(ctx, { x: zx, y: zy, s: 0.78 + fall * 0.7, t: twos(t), mood: 'brave', talk: lip('zerre', T).mo, look: [-0.6, 0.1], glow: 0.8 + fall });
  motes(ctx, t * 0.4, { seed: 81, n: 40, a: 0.8, up: -60, y0: camY - 560, y1: camY + 560 });
  if (fall > 0) {
    rays(ctx, zx, zy, 1500, t, [255, 232, 170], 0.7 * fall, 18);
    ring(ctx, zx, zy, 900 * fall, 16, [255, 240, 200], 0.7 * (1 - fall));
  }
  ctx.restore();
  fillAll(ctx, '#fffaf0', seg(t, 5.7, 6.35));
};

/* ───────────── 20. IŞIK YOLU ───────────── */
const PATHY = (v: number) => lerp(1190, 596, 1 - (1 - v) ** 2.3);
const PATHW = (v: number) => lerp(470, 15, 1 - (1 - v) ** 2.3);
const PATHX = (v: number) => 960 + Math.sin(v * 4.4 + 0.5) * 210 * (1 - v) ** 1.3;
export const lightPath: Draw = (ctx, t, _d, T) => {
  ctx.save();
  cam(ctx, W / 2, H / 2 - 10 * t, 1.04 + t * 0.012);
  skyNight(ctx, W, H, 520, 0.8);
  ctx.save();
  ctx.translate(0, -90);
  dreadSky(ctx, t, 0.55);
  ctx.restore();
  moon(ctx, 1490, 190, 84, 0.95);
  farShore(ctx, 'dead', -900, -80);
  sea(ctx, t, { y0: 560, top: '#312d78', mid: '#191a55', bot: '#07071f', wave: [190, 180, 255], wa: 0.34, n: 280, shines: [{ x: 1490, w: 200, c: [214, 200, 255], a: 0.4 }] });
  kizKulesi(ctx, 960, 600, 0.98, 'dead', 0, t);
  const rv = seg(t, 0.1, 2.5, (x) => x);
  // yol gövdesi
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const v = (i / 40) * rv;
    const w = PATHW(v) * (0.92 + 0.08 * Math.sin(v * 40 - t * 6));
    L.push([PATHX(v) - w / 2, PATHY(v)]);
    R.push([PATHX(v) + w / 2, PATHY(v)]);
  }
  const strip = poly([...L, ...R.slice().reverse()]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = vgrad(ctx, 590, 1120, [
    [0, 'rgba(255,226,160,.62)'],
    [0.3, 'rgba(255,196,110,.42)'],
    [1, 'rgba(255,160,84,.34)'],
  ]);
  ctx.fill(strip);
  ctx.strokeStyle = 'rgba(255,246,214,.75)';
  ctx.lineWidth = 3;
  ctx.stroke(strip);
  // yıldız taşlar
  for (let i = 0; i < 34; i++) {
    const v = (i + 0.4) / 34;
    if (v > rv) break;
    const pop = outBack(clamp((rv - v) * 9));
    const w = PATHW(v);
    ctx.save();
    ctx.translate(PATHX(v), PATHY(v));
    ctx.scale(pop, pop * 0.34);
    ctx.rotate(i * 0.7);
    ctx.fillStyle = `rgba(255,240,190,${0.4 + 0.25 * Math.sin(t * 5 + i)})`;
    ctx.fill(star(0, 0, w * 0.3, w * 0.14));
    ctx.restore();
  }
  ctx.restore();
  const hd = clamp(rv);
  if (rv < 1) {
    glow(ctx, PATHX(hd), PATHY(hd), 300 * (1.2 - hd), [255, 236, 180], 0.9);
    glint(ctx, PATHX(hd), PATHY(hd), 220 * (1.2 - hd), 'rgba(255,250,230,.9)', 0.06);
  }
  // denizden yükselen kollar
  for (let i = 0; i < 4; i++) {
    const sd = i % 2 ? 1 : -1;
    const r = 0.5 + 0.5 * Math.sin(t * 1.7 + i * 2);
    tendril(ctx, [960 + sd * (1050 - i * 60), 1180], [960 + sd * (620 - 130 * r - i * 20), 930 - 190 * r], t, i + 9, 110, 60);
  }
  const v = lerp(0.12, 0.6, smooth(t / 6.4) * 0.5 + (t / 6.4) * 0.5);
  const s = PATHW(v) / 122;
  const ph = twos(t) * 1.5;
  const ex = PATHX(v);
  const ey = PATHY(v);
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.translate(ex, ey);
  ctx.scale(1, -0.5);
  ctx.translate(-ex, -ey);
  drawElaFar(ctx, ex, ey, s, ph, LIGHT.star, -0.6, twos(t));
  ctx.restore();
  glow(ctx, ex, ey - 60 * s, 250 * s, [255, 220, 150], 0.4);
  drawElaFar(ctx, ex, ey, s, ph, LIGHT.star, -0.6, twos(t));
  drawZerre(ctx, { x: ex + 74 * s, y: ey - 214 * s + Math.sin(t * 4) * 8, s: 0.36 * s, t: twos(t), mood: 'happy', glow: 1 });
  for (let i = 0; i < 9; i++) {
    const a = (t * 2.4 + hash(i)) % 1;
    glint(ctx, ex + (hash(i + 3) - 0.5) * 190 * s, ey + 8 - a * 60 * s, 16 * s * (1 - a), `rgba(255,244,200,${1 - a})`, 0.2);
  }
  if (T > 130 && T < 133) ring(ctx, ex, ey, 120 * s * ((t * 1.5) % 1), 4, [255, 240, 200], 0.6 * (1 - ((t * 1.5) % 1)), 0.32);
  motes(ctx, t, { seed: 91, n: 50, a: 0.8, up: 50, y0: 520 });
  ctx.restore();
};

/* ───────────── 21. KULE VE GÖLGE ───────────── */
function rain(ctx: Ctx, t: number, a: number) {
  ctx.strokeStyle = `rgba(200,190,255,${a})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const v = 1500 + 900 * hash(i + 3);
    const y = ((t * v + hash(i) * 1600) % 1500) - 200;
    const x = ((hash(i + 7) * 2300 - y * 0.2) % 2300) - 100;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 14, y + 64);
  }
  ctx.stroke();
}
export const towerDread: Draw = (ctx, t, d) => {
  const up = inOut(clamp(t / (d - 0.6)));
  const tt = twos(t);
  const [sx, sy] = shake(t, 4);
  ctx.save();
  cam(ctx, W / 2 + sx, lerp(870, 470, up) + sy, lerp(1.16, 1.0, up));
  ctx.save();
  ctx.translate(0, -100);
  ctx.scale(1, 1.25);
  dreadSky(ctx, t);
  ctx.restore();
  drawKaralti(ctx, { x: 960, y: 1360, s: 1.5, t: tt, eye: 0.1 + 0.9 * seg(t, 3.0, 3.5), rage: 0.35, look: [0, 0.6], stars: 0.85 });
  sea(ctx, t, { y0: 980, y1: 1500, top: '#241d58', bot: '#060518', wave: [180, 160, 250], wa: 0.34, n: 150 });
  kizKulesi(ctx, 960, 1040, 2.05, 'dead', 0, t);
  glow(ctx, 1012, 408, 330, [255, 210, 130], 0.55);
  drawElaSide(ctx, { x: 990, y: 474, s: 0.21, t: tt, light: NIGHTSTAR, pose: STAND, wind: -0.7 });
  drawZerre(ctx, { x: 1044, y: 384 + Math.sin(tt * 3) * 4, s: 0.26, t: tt, mood: 'brave', glow: 1.1 });
  for (let i = 0; i < 6; i++) {
    const sd = i % 2 ? 1 : -1;
    const q = seg(t, 0.4 + i * 0.25, 2.6 + i * 0.25, inOut);
    tendril(ctx, [960 + sd * 1150, 1120 - i * 90], [960 + sd * lerp(900, 130 + 24 * i, q), 1000 - i * 112 + Math.sin(t * 1.6 + i) * 16], t * 0.7, i + 14, 118, 74);
  }
  ctx.restore();
  rain(ctx, t, 0.24);
  for (const f of [1.1, 3.05, 5.2]) fillAll(ctx, '#d9c6ff', bolt(t - f) * 0.5);
};

/* ───────────── 22. YÜZLEŞME ───────────── */
function railing(ctx: Ctx, y: number) {
  cel(ctx, poly([[-40, y + 150], [W + 40, y + 150], [W + 60, H + 60], [-60, H + 60]]), '#2a2856', '#080820', 5);
  for (let i = 0; i < 24; i++) {
    const x = -20 + i * 86;
    cel(ctx, blob([[x - 12, y + 150], [x - 9, y + 110], [x - 17, y + 70], [x - 8, y + 26], [x + 8, y + 26], [x + 17, y + 70], [x + 9, y + 110], [x + 12, y + 150]]), '#3a3870', '#080820', 4);
  }
  cel(ctx, poly([[-40, y], [W + 40, y], [W + 40, y + 30], [-40, y + 30]]), '#4a4884', '#080820', 5);
  ctx.fillStyle = 'rgba(206,170,255,.55)';
  ctx.fillRect(-40, y + 2, W + 80, 5);
}
export const standoff: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  const [sx, sy] = shake(t, 4);
  if (T < 144.3) {
    ctx.save();
    cam(ctx, W / 2 + sx + 12 * t, H / 2 + sy, 1.02 + 0.02 * t);
    dreadSky(ctx, t);
    drawKaralti(ctx, { x: 1270, y: 1540, s: 1.45, t: tt, eye: 1, rage: 0.45, look: [-0.7, 0.5], stars: 0.9, mouth: 0.25 + 0.75 * lip('karalti', T).mo });
    rain(ctx, t, 0.2);
    railing(ctx, 846);
    glow(ctx, 790, 650, 520, [255, 206, 130], 0.42);
    drawElaBack(ctx, {
      x: 520, y: 486, s: 0.62, t: tt, light: { ...mixLight(LIGHT.dread, LIGHT.star, 0.45), side: 1 }, wind: -0.95, pose: 'stand', lift: 0.2,
      behind: (c) => drawSimit(c, { x: 214, y: 156, s: 0.96, t: tt, light: { ...LIGHT.star, side: 1 }, view: 'back', headOnly: true, tilt: 0.1 }),
    });
    drawZerre(ctx, { x: 790, y: 650 + Math.sin(tt * 3) * 10, s: 0.94, t: tt, mood: 'brave', glow: 0.9, look: [0.5, -0.4] });
    ctx.restore();
  } else {
    const u = T - 144.3;
    dreadSky(ctx, t * 2);
    glow(ctx, 300, 300, 900, [150, 110, 240], 0.4);
    focusLines(ctx, t, { inner: 640, a: 0.32 * seg(u, 0, 0.5), color: '#cbb8ff' });
    rain(ctx, t, 0.16);
    drawEla(ctx, {
      x: 900 + sx, y: 520 + sy, s: 1.42 + 0.07 * outCubic(clamp(u / 2.4)), t: tt, light: { ...LIGHT.star, side: 1 }, yaw: 0.22, pitch: 0.12, roll: -0.03, open: 1, iris: 0.95,
      brow: -0.15, tilt: 1, look: [0.15, -0.5], wind: -0.9, blush: 0.2, refl: 0.6, ...say(T, 'grit', true),
      behind: (c) => drawSimit(c, { x: 212, y: 104, s: 0.96, t: tt, light: LIGHT.star, view: 'head', mood: 'curious', look: [-0.2, -0.8], tilt: 0.1, paws: true }),
    });
    drawZerre(ctx, { x: 1530, y: 560 + Math.sin(tt * 3) * 12, s: 1.3, t: tt, mood: 'brave', glow: 0.9, look: [-0.4, -0.4] });
  }
};

/* ───────────── 23. KALKAN ───────────── */
const HITS = [1.6, 2.4, 3.2, 4.0, 4.8];
export const shieldFight: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  let hit = 0;
  for (const h of HITS) if (t >= h) hit = Math.max(hit, 1 - (t - h) / 0.35);
  const broke = t - 4.8;
  const [sx, sy] = shake(t, 3 + 26 * Math.max(0, hit));
  const zx = 690;
  const zy = 500;
  const zz: Pt = broke > 0 ? [lerp(zx, 330, outCubic(clamp(broke / 0.9))), lerp(zy, 760, clamp(broke / 1.1) ** 2)] : [zx + 14 * hit, zy + Math.sin(tt * 4) * 8];
  const S0: Pt = [900, 520];
  ctx.save();
  cam(ctx, W / 2 + sx, H / 2 + sy, 1.06, -0.03);
  dreadSky(ctx, t * 2);
  drawKaralti(ctx, { x: 1640, y: 1270, s: 1.2, t: tt, eye: 1, rage: 1, look: [-0.9, 0.35], stars: 0.9, mouth: 0.6 + 0.4 * Math.sin(t * 9) });
  rain(ctx, t, 0.16);
  railing(ctx, 868);
  // Ela arkada, kalkanın ardında
  const pose = mixPose(STAND, KNEEL, 0);
  pose.arN = 1.35 + 0.1 * hit;
  pose.foN = 1.62;
  pose.arF = 1.2;
  pose.foF = 1.7;
  pose.torso = -0.1 - 0.16 * hit;
  pose.thN = -0.3;
  pose.shN = -0.42;
  pose.thF = 0.42;
  pose.shF = 0.1;
  drawElaSide(ctx, { x: 330 - 24 * hit, y: 1040, s: 1.42, t: tt, light: { ...LIGHT.star, side: 1 }, pose, wind: -0.95, mouth: 0.35, hood: hoodCat(LIGHT.star, tt) });
  // kollar
  HITS.forEach((h, i) => {
    const q = t < h ? seg(t, h - 0.34, h, inCubic) : 1 - seg(t, h + 0.08, h + 0.6);
    if (q <= 0) return;
    const tg: Pt = [S0[0] + (i === 4 ? -120 : 320 * Math.cos((i - 1.5) * 0.5)), S0[1] + (i - 1.8) * 120];
    const n = i >= 3 ? 3 : 1;
    for (let j = 0; j < n; j++) tendril(ctx, [1980, 180 + i * 150 + j * 130], [lerp(1900, tg[0], q), lerp(400 + i * 90, tg[1] + (j - (n - 1) / 2) * 130, q)], t, i * 3 + j, 128, 60);
  });
  const on = outElastic(clamp((t - 0.7) / 0.9));
  if (broke < 0) {
    shield(ctx, S0[0], S0[1], 372 * on, t, 0.95, [255, 222, 140], Math.max(0, hit) * 0.9);
    // çatlaklar
    const cr = seg(t, 3.2, 4.7);
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'miter';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4;
      ctx.beginPath();
      ctx.moveTo(S0[0] + 120, S0[1] + 20);
      for (let j = 1; j <= 5; j++) {
        const r = (j / 5) * 340 * cr;
        const b = a + (hash(i * 7 + j) - 0.5) * 0.7;
        ctx.lineTo(S0[0] + 120 * (1 - j / 5) + Math.cos(b) * r, S0[1] + Math.sin(b) * r);
      }
      if (cr > 0) ctx.stroke();
    }
  } else {
    // tuzla buz
    const k = clamp(broke / 1.4);
    for (let i = 0; i < 46; i++) {
      const a = hash(i) * TAU;
      const r = 120 + 260 * hash(i + 3) + 900 * outCubic(k) * (0.4 + 0.6 * hash(i + 8));
      const q = 20 + 46 * hash(i + 5);
      ctx.save();
      ctx.translate(S0[0] + Math.cos(a) * r - 200 * k, S0[1] + Math.sin(a) * r + 260 * k * k);
      ctx.rotate(k * 9 * (hash(i + 2) - 0.5) + i);
      ctx.fillStyle = `rgba(255,232,168,${0.85 * (1 - k)})`;
      ctx.fill(poly([[-q, -q * 0.4], [q * 0.8, -q * 0.7], [q * 0.3, q]]));
      ctx.restore();
    }
  }
  if (hit > 0 && broke < 0) {
    const i = HITS.filter((h) => t >= h).length - 1;
    const p: Pt = [S0[0] + 320 * Math.cos((i - 1.5) * 0.5), S0[1] + (i - 1.8) * 120];
    rays(ctx, p[0], p[1], 620, t * 5, [255, 246, 220], 0.9 * hit, 16);
    ring(ctx, p[0], p[1], 420 * (1 - hit), 14, [255, 240, 200], hit);
    scatter(ctx, p[0], p[1], 1 - hit, { n: 26, R: 420, c: [[255, 240, 200], [200, 170, 255]], size: 14, seed: i * 40 });
  }
  drawZerre(ctx, { x: zz[0], y: zz[1], s: 1.2, t: tt, mood: broke > 0 ? 'weak' : 'brave', talk: lip('zerre', T).mo, glow: 0.8, life: broke > 0 ? lerp(1, 0.4, clamp(broke)) : 1, rot: broke > 0 ? -broke * 5 : 0.1, look: [0.8, 0] });
  ctx.restore();
  impact(ctx, t - 1.6, 1210, 330);
  impact(ctx, t - 4.8, 820, 520);
};

/* ───────────── 24. IŞIĞIM YETMİYOR ───────────── */
export const fading: Draw = (ctx, t, d, T) => {
  const tt = twos(t);
  const life = lerp(0.5, 0.1, t / d) + 0.13 * Math.max(0, noise(t * 6, 2)) * (Math.sin(t * 44) > 0 ? 1 : 0.2);
  dreadSky(ctx, t);
  drawKaralti(ctx, { x: 960, y: 1420, s: 1.6, t: tt, eye: 0.55, rage: 0.2, look: [0, 0.4], stars: 0.4, alpha: 0.6 });
  fillAll(ctx, '#0a0722', 0.42);
  rain(ctx, t, 0.16);
  const z = 1.34 + 0.05 * smooth(t / d);
  const L = { ...mixLight(LIGHT.dread, LIGHT.star, life), side: 1 };
  drawEla(ctx, {
    x: 960, y: 318, s: z, t: tt, light: L, yaw: 0.03, pitch: -0.2, roll: 0.05, look: [0, 0.75], open: 0.82 * Math.max(0.2, blinkAt(tt, [2.1])), brow: 0.65, tilt: -1, wind: -0.35, blush: 0.1,
    refl: life * 0.9, hands: true, under: life * 0.7, tear: 0.45, ...say(T, 'wavy'),
    behind: (c) => drawSimit(c, { x: 214, y: 116, s: 0.95, t: tt, light: L, view: 'head', mood: 'curious', look: [-0.7, 0.8], tilt: 0.16, paws: true }),
  });
  drawZerre(ctx, { x: 960, y: 318 + 330 * z, s: 1.08, t: tt, mood: 'weak', life, glow: 0.7, talk: lip('zerre', T).mo * 0.6, rot: 0.14 + Math.sin(tt * 1.4) * 0.05 });
};

/* ───────────── 25. BENİMKİNİ DE AL ───────────── */
export const resolve: Draw = (ctx, t, d, T) => {
  const tt = twos(t);
  const k = seg(t, 0.5, 2.0);
  dreadSky(ctx, t);
  glow(ctx, 960, 900, 1500, [255, 190, 110], 0.85 * k);
  // dedenin hatırası
  const mem = win(t, 0.25, 0.7, 1.2, 1.7);
  if (mem > 0) {
    glow(ctx, 1480, 420, 560, [255, 214, 150], 0.4 * mem);
    group(ctx, 0.72 * mem, (c) => grandpa(c, 1480, 800, 2.5, tt + 6));
  }
  rays(ctx, 960, 880, 1500, t, [255, 220, 150], 0.5 * k, 20);
  if (t > 2.6) focusLines(ctx, t, { inner: 660, a: 0.55 * seg(t, 2.6, 3.6), color: '#fff0c8' });
  const op = t < 1.15 ? 0 : seg(t, 1.15, 1.35);
  const [sx, sy] = shake(t, 5 * seg(t, 2, 4));
  drawEla(ctx, {
    x: 960 + sx, y: 516 + sy, s: 1.4 + 0.16 * smooth(t / d), t: tt, light: { ...mixLight(LIGHT.dread, LIGHT.star, k), side: 1 }, yaw: 0.05, pitch: lerp(-0.1, 0.08, op), open: op * 1.05,
    brow: lerp(0.3, -0.1, op), tilt: lerp(-0.5, 0.95, op), look: [0, lerp(0.3, -0.25, op)], wind: lerp(-0.4, 0.12, k), lift: 0.95 * k, refl: k, under: k, blush: 0.45, ...say(T, 'flat', true),
  });
  glow(ctx, 960, 980, 420 * k, [255, 236, 180], 0.9 * k);
  motes(ctx, t, { seed: 101, n: 70, a: k, up: 420, size: 9 });
};

/* ───────────── 26. PARLA! ───────────── */
export const clash: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  const fire = t - 1.2;
  const f = clamp(fire / 0.5);
  const [sx, sy] = shake(t, 3 + 18 * f);
  const charge = seg(t, 0, 1.2);
  const top: Pt = [960, 470];
  ctx.save();
  cam(ctx, W / 2 + sx, H / 2 + sy, 1.05 + 0.03 * t);
  dreadSky(ctx, t * 2);
  drawKaralti(ctx, { x: 960, y: 1330, s: 1.36, t: tt, eye: 1 - 0.45 * seg(fire, 1.2, 2.6), rage: 1, look: [0, 0.4], stars: 0.8 + f, mouth: 0.4 + 0.6 * f });
  // gövdede ışık çatlakları
  if (fire > 0.3) {
    const cr = seg(fire, 0.3, 3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + 0.2;
      const p: Pt[] = [[960, 640]];
      for (let j = 1; j <= 6; j++) {
        const r = (j / 6) * 820 * cr;
        const b = a + (hash(i * 9 + j) - 0.5) * 0.5;
        p.push([960 + Math.cos(b) * r, 620 + Math.sin(b) * r * 0.9]);
      }
      ink(ctx, p, (u) => 26 * (1 - u) + 2, 'rgba(255,214,140,.35)', 2);
      ink(ctx, p, (u) => 10 * (1 - u) + 1, 'rgba(255,250,230,.95)', 2);
    }
    ctx.restore();
  }
  if (fire > 0) {
    // ışık sütunu
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const w = (120 + 420 * outCubic(clamp(fire / 1.6))) * (1 + 0.06 * Math.sin(t * 40));
    for (const [m, a] of [[1.9, 0.2], [1.2, 0.35], [0.6, 0.85]]) {
      const g = ctx.createLinearGradient(960 - w * m, 0, 960 + w * m, 0);
      g.addColorStop(0, 'rgba(255,206,120,0)');
      g.addColorStop(0.5, `rgba(255,240,196,${a})`);
      g.addColorStop(1, 'rgba(255,206,120,0)');
      ctx.fillStyle = g;
      ctx.fill(poly([[960 - w * m * 0.25, top[1] + 60], [960 + w * m * 0.25, top[1] + 60], [960 + w * m, -300], [960 - w * m, -300]]));
    }
    ctx.restore();
    ring(ctx, top[0], top[1], 1300 * outCubic(clamp(fire / 0.9)), 24, [255, 240, 200], 1 - clamp(fire / 0.9));
    rays(ctx, top[0], top[1], 1700, t * 2, [255, 232, 176], 0.5 + 0.3 * Math.sin(t * 20), 26);
  } else {
    // enerji toplanıyor
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 50; i++) {
      const u = (t * 1.3 + hash(i)) % 1;
      const a = hash(i + 4) * TAU;
      const r = 900 * (1 - u) ** 1.5;
      const p0: Pt = [top[0] + Math.cos(a) * r, top[1] + Math.sin(a) * r];
      const p1: Pt = [top[0] + Math.cos(a) * r * 1.2, top[1] + Math.sin(a) * r * 1.2];
      ink(ctx, [p1, p0], (q) => 5 * q, css([255, 232, 170], u * charge), 2);
    }
    ctx.restore();
  }
  railing(ctx, 940);
  glow(ctx, 960, 700, 800, [255, 214, 140], 0.5 * charge);
  drawElaBack(ctx, { x: 960, y: 724, s: 0.44, t: tt, light: { ...LIGHT.star, side: 1 }, wind: 0.35 + 0.4 * f, pose: 'raise', arms: seg(t, 0, 0.35, outBack), lift: 0.6 + 0.5 * f });
  drawZerre(ctx, { x: top[0], y: top[1] + 40 - 30 * charge, s: lerp(0.8, 1.35, charge) + 0.25 * f, t: tt, mood: 'brave', glow: 1 + f, life: 1, rot: 0 });
  ctx.restore();
  impact(ctx, fire, 960, 440);
  if (T > 163.5 && fire > 0.1) focusLines(ctx, t, { inner: 700, a: 0.5, color: '#fff6dc', y: 440 });
};

/* ───────────── 27. KARANLIĞIN İÇİ ───────────── */
function hush(ctx: Ctx, t: number, o: { warm?: number; n?: number; up?: number; floor?: boolean } = {}) {
  const w = o.warm ?? 0;
  const c = layer('hush', W, H, (g) => {
    g.fillStyle = vgrad(g, 0, H, [
      [0, '#6f66c4'],
      [0.4, '#a297e2'],
      [0.72, '#d6c9f6'],
      [0.735, '#bdb0ea'],
      [1, '#6d62ba'],
    ]);
    g.fillRect(0, 0, W, H);
    cumulus(g, 300, 800, 1000, 210, 71, CLOUD.white, [0.2, -0.6]);
    cumulus(g, 1500, 800, 1100, 240, 75, CLOUD.white, [-0.2, -0.6]);
    const q = g.createLinearGradient(0, 760, 0, 860);
    q.addColorStop(0, 'rgba(214,201,246,0)');
    q.addColorStop(1, 'rgba(189,176,234,1)');
    g.fillStyle = q;
    g.fillRect(0, 760, W, 330);
    g.fillStyle = vgrad(g, 860, H, [[0, 'rgba(109,98,186,0)'], [1, 'rgba(82,72,164,.9)']]);
    g.fillRect(0, 860, W, 220);
  });
  blit(ctx, c, 0, 0, W, H);
  if (w > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    fillAll(ctx, '#ff8f6a', 0.85 * w);
    ctx.restore();
    glow(ctx, 960, 760, 1250, [255, 186, 140], 0.2 * w);
  }
  const cols: RGB[] = [[255, 240, 190], [255, 255, 255], [200, 214, 255], [255, 214, 200]];
  for (let i = 0; i < (o.n ?? 54); i++) {
    const a = hash(i) * TAU + t * 0.05;
    const r = 260 + 900 * hash(i + 20);
    const x = 960 + Math.cos(a) * r;
    const rise = ((o.up ?? 0) * t * (0.4 + hash(i + 9)) * 160) % 1500;
    const y = 440 + Math.sin(a) * r * 0.46 + Math.sin(t * 0.9 + i) * 12 - rise;
    const s = 6 + 15 * hash(i + 31) ** 2;
    const c2 = cols[i % 4];
    glow(ctx, x, y, s * 4, c2, 0.2);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.3 * (hash(i + 2) - 0.5) + i);
    ctx.fillStyle = css(c2, 0.92);
    ctx.fill(star(0, 0, s, s * 0.46));
    ctx.restore();
  }
}
const mirror = (ctx: Ctx, y: number, a: number, f: () => void) => {
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(0, y * 2);
  ctx.scale(1, -1);
  f();
  ctx.restore();
};
export const darkHeart: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  if (T < 172.9) {
    ctx.save();
    cam(ctx, W / 2 + 40, H / 2 + 10, 1.02 + 0.02 * t);
    hush(ctx, t);
    const ex = lerp(470, 690, smooth(clamp(t / 3)));
    const walk = 1 - seg(t, 2.5, 3.1);
    const p = mixPose(STAND, runPose(tt * 0.62, 0.42), 0.8 * walk);
    p.torso = 0.05;
    p.air = 0;
    p.arN *= 0.5;
    p.foN = p.arN + 0.3;
    p.arF *= 0.5;
    p.foF = p.arF + 0.3;
    const ela = () => drawElaSide(ctx, { x: ex, y: 900, s: 1.08, t: tt, light: LIGHT.hush, pose: p, wind: -0.18, mouth: 0 });
    const min = () => drawMini(ctx, { x: 1300, y: 902, s: 1.12, t: tt, hug: true, look: [-0.1, 0.7], tear: 0.6, eye: blinkAt(tt, [1.4]) });
    mirror(ctx, 906, 0.2, () => {
      ela();
      min();
    });
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.5 + i / 3) % 1;
      ring(ctx, 1300, 908, 60 + 230 * k, 3, [255, 255, 255], 0.5 * (1 - k), 0.16);
    }
    min();
    ela();
    ctx.restore();
  } else {
    const u = T - 172.9;
    ctx.save();
    cam(ctx, W / 2, H / 2 + 20, 1.0 + 0.012 * u);
    hush(ctx, t, { n: 34 });
    fillAll(ctx, '#8f86d6', 0.2);
    glow(ctx, 960, 640, 700, [255, 255, 255], 0.14);
    const lift = seg(T, 176.2, 176.9);
    drawMini(ctx, { x: 960 + noise(tt * 9, 1) * 1.6, y: 948, s: 3.15, t: tt, hug: true, tear: 0.95, look: [lerp(0, -0.55, lift), lerp(0.7, -0.15, lift)], eye: blinkAt(tt, [5.1, 7.6]) });
    ctx.restore();
  }
};

/* ───────────── 28. SEN DE KORKUYORSUN ───────────── */
export const understanding: Draw = (ctx, t, d, T) => {
  const tt = twos(t);
  hush(ctx, t, { n: 40, warm: 0.2 * (t / d) });
  fillAll(ctx, '#9a90dc', 0.18);
  drawEla(ctx, {
    x: 900, y: 500 + 24 * smooth(t / d), s: 1.4, t: tt, light: LIGHT.hush, yaw: 0.26, pitch: -0.12, roll: 0.05, look: [0.3, 0.55], open: blinkAt(tt, [0.7, 3.4]) * 0.95,
    brow: 0.6, tilt: -0.8, blush: 0.4, wind: 0.16, tear: 0.4, ...say(T, t > 4.9 ? 'smile' : 'flat'),
  });
  motes(ctx, t, { seed: 111, n: 30, a: 0.6, up: 26, c: [255, 255, 255] });
};

/* ───────────── 29. ATKI ───────────── */
export const scarfGift: Draw = (ctx, t, d, T) => {
  const tt = twos(t);
  const warm = seg(t, 2.6, 5.5);
  ctx.save();
  cam(ctx, W / 2 + 30, H / 2 + 60, 1.08 + 0.07 * smooth(t / d));
  hush(ctx, t, { warm });
  // sisin içinde dede: atkı ondan kalma
  const mem = win(t, 1.8, 2.8, 5.2, 6.8);
  if (mem > 0) {
    group(ctx, 0.34 * mem, (c) => grandpa(c, 520, 800, 2.3, tt + 6));
  }
  const on = t >= 3.0;
  const lean = seg(t, 0.8, 1.9);
  const pose = { ...KNEEL };
  pose.torso = 0.16 + 0.12 * lean;
  pose.arN = 0.3 + 0.75 * lean;
  pose.foN = 0.8 + 0.7 * lean;
  pose.arF = 0.4 + 0.75 * lean;
  pose.foF = 1.0 + 0.62 * lean;
  const o = { x: 800, y: 912, s: 1.46, pose };
  const J = solveSide(o);
  const l = lip('ela', T);
  const ela = () => drawElaSide(ctx, { ...o, t: tt, light: LIGHT.hush, wind: -0.14, scarf: t < 1.7, mouth: l.mo, smile: true, shut: tt > 4.6 && tt < 4.8 });
  const pop = outBack(clamp((t - 3.0) / 0.45));
  const min = () =>
    drawMini(ctx, { x: 1150, y: 916, s: 1.36 * (1 + 0.05 * (on ? 1 - pop : 0)), t: tt, hug: true, scarf: on ? 1 : 0, look: [-0.55, on ? -0.3 : -0.1], tear: 0.5 + 0.4 * warm, eye: on && t < 3.5 ? 1.12 : blinkAt(tt, [1.2, 5.4]) });
  mirror(ctx, 918, 0.17, () => {
    ela();
    min();
  });
  glow(ctx, 1150, 800, 520, [255, 170, 130], 0.32 * warm);
  min();
  ela();
  if (t >= 1.7 && !on) {
    // atkı elden ele
    const k = smooth((t - 1.7) / 1.3);
    const n = J.world(J.N);
    const b: Pt = [lerp(n[0], 1106, k), lerp(n[1], 856, k) - 120 * Math.sin(Math.PI * k)];
    ribbon(ctx, b, { len: 250, ang: lerp(2.7, 0.7, k), w: 46, amp: 26, t: tt, speed: 7, base: '#ee4058', shade: '#a32049', light: '#ff8583', line: '#2b1236', lw: 3.4, n: 11 });
    motes(ctx, t, { seed: 120, n: 12, a: 0.8, up: 50, x0: b[0] - 160, x1: b[0] + 200, y0: b[1] - 140, y1: b[1] + 140 });
  }
  if (on) {
    scatter(ctx, 1150, 850, (t - 3.0) / 1.5, { n: 34, R: 320, c: [[255, 214, 170], [255, 170, 160], [255, 255, 255]], size: 13 });
    ring(ctx, 1150, 850, 420 * outCubic(clamp((t - 3) / 1)), 7, [255, 220, 190], 0.7 * (1 - clamp((t - 3) / 1)));
  }
  ctx.restore();
};

/* ───────────── 30. SEN OLMASAN ───────────── */
export const confession: Draw = (ctx, t, d, T) => {
  const tt = twos(t);
  hush(ctx, t, { warm: 0.85, n: 48 });
  glow(ctx, 1300, 380, 900, [255, 206, 160], 0.2);
  const end = seg(T, 200.4, 200.9);
  drawEla(ctx, {
    x: 930, y: 505 - 6 * t, s: 1.4 + 0.05 * smooth(t / d), t: tt, light: { ...mixLight(LIGHT.hush, LIGHT.dawn, 0.25), amb: [1.04, 0.95, 0.97] }, yaw: 0.2, pitch: -0.05, roll: 0.06 * end, look: [0.25, 0.4],
    open: Math.min(blinkAt(tt, [2.7]), 1 - end), smile: Math.max(0.12, end), brow: 0.5, tilt: -0.6, blush: 0.75, tear: 0.3 + 0.7 * seg(t, 2.8, 3.8), wind: 0.22, scarf: false,
    ...say(T, 'smile'),
  });
  motes(ctx, t, { seed: 131, n: 46, a: 0.85, up: 44, c: [255, 240, 206] });
};

/* ───────────── 31. SERBEST ───────────── */
export const starsFreed: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  const go = seg(T, 205.8, 206.6);
  ctx.save();
  cam(ctx, W / 2, H / 2 + 24 - 40 * go, 1.02 + 0.03 * t);
  hush(ctx, t, { warm: 0.85, n: 60, up: go * 1.6 });
  glow(ctx, 960, 640, 900, [255, 214, 170], 0.18 + 0.4 * go);
  const smile = T > 206.1 ? 1 : 0;
  if (go > 0) {
    const u = T - 205.8;
    for (let i = 0; i < 90; i++) {
      const k = clamp((u - hash(i) * 0.9) / 1.5);
      if (k <= 0) continue;
      const a = -Math.PI / 2 + (hash(i + 3) - 0.5) * 2.7;
      const r = 1200 * k ** 1.4;
      const x = 960 + Math.cos(a) * r;
      const y = 700 + Math.sin(a) * r;
      const s = (12 + 22 * hash(i + 6)) * Math.min(1, k * 6);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(u * 3 + i);
      ctx.fillStyle = i % 3 ? '#fff0b8' : '#ffffff';
      ctx.fill(star(0, 0, s, s * 0.46));
      ctx.restore();
      glow(ctx, x, y, s * 3.4, [255, 230, 170], 0.4);
    }
  }
  drawMini(ctx, { x: 960, y: 946 - 16 * go, s: 3.05, t: tt, hug: go < 0.3, scarf: 1, tear: 1 - 0.3 * smile, look: [-0.5, -0.35], smile, arms: go, eye: blinkAt(tt, [0.5, 2.7]) * 1.05 });
  ctx.restore();
};

/* ───────────── 32. FENER ───────────── */
export const lanternLit: Draw = (ctx, t, d) => {
  const tt = twos(t);
  const fire = t - 1.6;
  const lamp = fire < 0 ? 0.12 * seg(t, 0.3, 1.5) * (0.7 + 0.3 * Math.sin(t * 20)) : 1;
  const dis = seg(t, 2.2, 6.6);
  const [sx, sy] = shake(t, fire > 0 ? 9 * (1 - clamp(fire / 1.5)) : 1);
  const LY = 866 - 308 * 1.36;
  ctx.save();
  cam(ctx, W / 2 + sx, lerp(500, H / 2, smooth(clamp(t / 7))) + sy, lerp(1.3, 1.0, inOut(clamp((t - 1) / (d - 2)))));
  skyNight(ctx, W, H, 780, 0.9);
  milky(ctx, seg(t, 4.2, 8), -60, -80, W * 1.08, H);
  dreadSky(ctx, t, 1 - seg(t, 1.8, 5));
  stars(ctx, t, { seed: 21, n: 520, h: 780, alive: (_x, y, i) => seg(t, 3.4 + hash(i) * 2.6 + (1 - y / 780) * 0.8, 4.0 + hash(i) * 2.6 + (1 - y / 780) * 0.8) });
  // gölge büyüyüp göğe karışıyor
  drawKaralti(ctx, { x: 960, y: 1080 + 140 * dis, s: 1.02 + 0.85 * dis, t: tt, eye: 1 - seg(t, 1.9, 2.6), rage: 0, stars: 1.1, look: [0, 0.2], fade: seg(t, 3.0, 6.4) });
  if (fire > 0) {
    // göğe yükselen sütun
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const w = 30 + 190 * outCubic(clamp(fire / 1.1)) * (1 - 0.35 * seg(t, 6, d));
    for (const [m, a] of [[2.2, 0.16], [1, 0.4], [0.4, 0.85]]) {
      const g = ctx.createLinearGradient(960 - w * m, 0, 960 + w * m, 0);
      g.addColorStop(0, 'rgba(255,206,120,0)');
      g.addColorStop(0.5, `rgba(255,242,204,${a * (1 - 0.4 * seg(t, 6.5, d))})`);
      g.addColorStop(1, 'rgba(255,206,120,0)');
      ctx.fillStyle = g;
      ctx.fill(poly([[960 - w * m * 0.16, LY], [960 + w * m * 0.16, LY], [960 + w * m, -500], [960 - w * m, -500]]));
    }
    // dönen huzme
    for (const q of [0, Math.PI]) {
      const a = t * 0.9 + q;
      const len = 1500 * Math.abs(Math.cos(a)) + 200;
      const sd = Math.cos(a) > 0 ? 1 : -1;
      const g = ctx.createLinearGradient(960, 0, 960 + sd * len, 0);
      g.addColorStop(0, 'rgba(255,240,196,.62)');
      g.addColorStop(1, 'rgba(255,240,196,0)');
      ctx.fillStyle = g;
      ctx.fill(poly([[960, LY - 8], [960 + sd * len, LY - 150 - 40 * Math.sin(a)], [960 + sd * len, LY + 110 - 40 * Math.sin(a)], [960, LY + 8]]));
    }
    ctx.restore();
    rays(ctx, 960, LY, 1100, t, [255, 220, 150], 0.3 * (1 - 0.6 * seg(t, 4, 8)), 22);
    ring(ctx, 960, LY, 1500 * outCubic(clamp(fire / 1.3)), 20, [255, 240, 200], 0.9 * (1 - clamp(fire / 1.3)));
  }
  // yutulan yıldızlar yerlerine dönüyor
  if (t > 2.1) {
    for (let i = 0; i < 230; i++) {
      const k = clamp((t - 2.1 - hash(i) * 3.4) / 2.5);
      if (k <= 0 || k >= 1) continue;
      const a0 = hash(i + 3) * TAU;
      const r0 = 420 * Math.sqrt(hash(i + 6));
      const x0 = 960 + Math.cos(a0) * r0;
      const y0 = 760 + Math.sin(a0) * r0 * 0.6;
      const x1 = hash(i + 11) * W * 1.1 - 90;
      const y1 = hash(i + 14) * 640 - 40;
      const e = outCubic(k);
      const mx = lerp(x0, x1, 0.25) + (hash(i + 17) - 0.5) * 300;
      const x = (1 - e) ** 2 * x0 + 2 * (1 - e) * e * mx + e * e * x1;
      const y = (1 - e) ** 2 * y0 + 2 * (1 - e) * e * (y0 - 420) + e * e * y1;
      const s = (7 + 12 * hash(i + 21)) * (1 - 0.6 * k);
      const c: RGB = i % 3 ? [255, 236, 176] : [200, 216, 255];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 2 + i);
      ctx.fillStyle = css(c, Math.min(1, (1 - k) * 4));
      ctx.fill(star(0, 0, s, s * 0.46));
      ctx.restore();
      if (i % 2) glow(ctx, x, y, s * 4, c, 0.36 * (1 - k * 0.5));
    }
  }
  sea(ctx, t, { y0: 780, top: '#2b2e78', mid: '#171b55', bot: '#070925', wave: [180, 186, 250], wa: 0.34, shines: [{ x: 960, w: 420, c: [255, 226, 150], a: 0.75 * (fire > 0 ? 1 : lamp) }] });
  kizKulesi(ctx, 960, 866, 1.36, fire > 0 ? 'lit' : 'dead', lamp, t);
  ctx.restore();
  if (fire > 0) fillAll(ctx, '#fffaf0', 0.95 * (1 - clamp(fire / 0.7)));
};

/* ───────────── 33. VEDA ───────────── */
export const farewell: Draw = (ctx, t, _d, T) => {
  const tt = twos(t);
  const up = clamp((T - 220.4) / 2.6);
  skyNight(ctx, W, H, 1150, 1);
  ctx.save();
  ctx.translate(0, 60 * up);
  milky(ctx, 1, -120, -120, W * 1.15, H * 1.15);
  stars(ctx, t, { seed: 21, n: 430 });
  ctx.restore();
  glow(ctx, 960, 1120, 900, [255, 214, 140], 0.35);
  const zy = lerp(500, -240, inCubic(up));
  const zx = 1360 + 60 * Math.sin(up * 3);
  const l = { ...LIGHT.star, side: 1 };
  drawEla(ctx, {
    x: 720, y: 560, s: 1.32, t: tt, light: mixLight(l, { ...LIGHT.night, side: 1 }, up * 0.5), yaw: 0.36, pitch: 0.02 + 0.2 * up, roll: -0.04 - 0.05 * up, look: [0.55, -0.1 - 0.6 * up],
    open: T > 222.9 ? 0 : blinkAt(tt, [1.6]), smile: T > 222.9 ? 1 : 0.1, brow: 0.5, tilt: -0.55, blush: 0.6, tear: 0.55 + 0.45 * up, refl: 1 - up * 0.4, wind: 0.42, scarf: false, ...say(T, 'smile'),
    behind: (c) => drawSimit(c, { x: -212, y: 112, s: 0.96, t: tt, light: l, view: 'head', mood: 'happy', tilt: -0.1, paws: true }),
  });
  if (up > 0) {
    const p: Pt[] = [];
    for (let i = 0; i <= 5; i++) {
      const u = clamp(up - (5 - i) * 0.05);
      p.push([1360 + 60 * Math.sin(u * 3), lerp(500, -240, inCubic(u)) + (5 - i) * 9 + 34]);
    }
    comet(ctx, p, 18, clamp(up * 3));
  }
  drawZerre(ctx, { x: zx, y: zy + Math.sin(tt * 2.4) * 12 * (1 - up), s: 1.75 - 0.6 * up, t: tt, mood: T > 220.2 ? 'happy' : 'calm', talk: lip('zerre', T).mo, look: [-0.6, 0.1], glow: 1 });
  motes(ctx, t, { seed: 141, n: 40, a: 0.8, up: 70 });
};

/* ───────────── 34. IŞIKLAR DÖNÜYOR ───────────── */
const EVE: Pt = [742, 196];
export const starsReturn: Draw = (ctx, t, d) => {
  ctx.save();
  cam(ctx, W / 2, H / 2, 1.1 - 0.08 * smooth(t / d));
  const on = (a: number) => (u: number) => {
    const q = t - a - u * 1.7;
    return q < 0 ? 0 : q < 0.25 ? (Math.sin(q * 90) > 0 ? 1 : 0.3) : 1;
  };
  const k = clamp((t - 2.3) / 2.2);
  nightWorld(ctx, t, {
    far: -230,
    near: 1230,
    farA: on(0.5),
    nearA: on(1.3),
    dead: 1 - seg(t, 0.8, 3.2),
    shines: [{ x: 560, w: 130, c: [255, 224, 150], a: 0.6 }],
    behind: () => {
      milky(ctx, 1, -60, -160, W * 1.08, H);
      stars(ctx, t, { seed: 12, n: 560, h: 640 });
    },
  });
  kizKulesi(ctx, 560, 716, 0.44, 'lit', 1, t);
  if (k > 0) {
    const at = (u: number): Pt => [lerp(562, EVE[0], u) - 120 * Math.sin(Math.PI * u), lerp(580, EVE[1], outCubic(u))];
    if (k < 1) {
      const p: Pt[] = [];
      for (let i = 0; i <= 6; i++) p.push(at(lerp(Math.max(0, k - 0.4), k, i / 6)));
      comet(ctx, p, 12);
    } else {
      const e = outElastic(clamp((t - 4.5) / 1.1));
      glow(ctx, EVE[0], EVE[1], 200 * e, [255, 240, 206], 0.7);
      glint(ctx, EVE[0], EVE[1], 120 * e, 'rgba(255,250,232,.95)', 0.06);
      ctx.fillStyle = '#fffdf2';
      ctx.fill(ell(EVE[0], EVE[1], 9 * e, 9 * e));
      ring(ctx, EVE[0], EVE[1], 260 * outCubic(clamp((t - 4.5) / 0.9)), 5, [255, 240, 200], 0.8 * (1 - clamp((t - 4.5) / 0.9)));
    }
  }
  ctx.restore();
};

/* ───────────── 35. YILDIZLARIN EVİ ───────────── */
/** Gökte Karaltı: kızıl atkı bulutsusu ve gülümseyen gözler */
function skyFriend(ctx: Ctx, t: number, a: number) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const wave = (dy: number, k: number): Pt[] => {
    const p: Pt[] = [];
    for (let i = 0; i <= 9; i++) p.push([470 + i * 100, 402 + dy + Math.sin(i * 0.75 + t * 0.5 + k) * 30 - i * 5]);
    return p;
  };
  for (const [dy, w, al, c] of [
    [0, 88, 0.12, [255, 70, 96]],
    [6, 52, 0.18, [255, 84, 104]],
    [-6, 24, 0.26, [255, 140, 140]],
    [12, 8, 0.4, [255, 190, 180]],
  ] as [number, number, number, RGB][])
    ink(ctx, wave(dy, dy * 0.02), (u) => w * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 0.7, css(c, al * a), 5);
  // yıldızdan iki gülen göz
  for (const s of [-1, 1]) {
    const pts: Pt[] = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6;
      pts.push([1050 + s * 124 - 56 + u * 112, 262 - Math.sin(Math.PI * u) * 44 + 24 * Math.abs(u - 0.5)]);
    }
    ctx.strokeStyle = css([200, 206, 255], 0.3 * a);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
    ctx.stroke();
    pts.forEach((q, i) => {
      glow(ctx, q[0], q[1], 22, [210, 214, 255], 0.55 * a);
      glint(ctx, q[0], q[1], 13 + 4 * Math.sin(t * 3 + i), css([240, 242, 255], 0.95 * a), 0.16);
    });
  }
  ctx.restore();
}
export const epilogue: Draw = (ctx, t, d) => {
  const tt = twos(t);
  const e = smooth(t / d);
  ctx.save();
  cam(ctx, W / 2 + 90 * (1 - e), H / 2 + 40 - 60 * e, 1.14 - 0.12 * e);
  nightWorld(ctx, t, {
    far: -230,
    near: 1230,
    shines: [{ x: 420, w: 120, c: [255, 224, 150], a: 0.55 }],
    behind: () => {
      ctx.save();
      ctx.translate(0, 26 * e);
      milky(ctx, 1, -60, -170, W * 1.08, H);
      stars(ctx, t, { seed: 12, n: 560, h: 660 });
      ctx.restore();
      skyFriend(ctx, t, seg(t, 4.6, 7.6));
    },
  });
  const beam = t * 0.8;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const len = 760 * Math.cos(beam);
  const g = ctx.createLinearGradient(420, 0, 420 + len, 0);
  g.addColorStop(0, 'rgba(255,236,190,.5)');
  g.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = g;
  ctx.fill(poly([[420, 583], [420 + len, 556], [420 + len, 626], [420, 591]]));
  ctx.restore();
  kizKulesi(ctx, 420, 714, 0.42, 'lit', 1, t);
  glow(ctx, EVE[0], EVE[1], 190, [255, 240, 206], 0.65);
  glint(ctx, EVE[0], EVE[1], 108 + 10 * Math.sin(t * 4), 'rgba(255,250,232,.95)', 0.06);
  ctx.fillStyle = '#fffdf2';
  ctx.fill(ell(EVE[0], EVE[1], 8.5, 8.5));
  tileRoof(ctx, 'night', 0, 850);
  antenna(ctx, 470, 874, 1.05, '#120d2e');
  chimney(ctx, 270, 884, 1.42, 'night');
  ctx.fillStyle = 'rgba(8,6,30,.45)';
  ctx.fill(ell(1160, 906, 230, 24));
  const L = { ...mixLight(LIGHT.night, LIGHT.star, 0.35), side: -1 };
  drawElaBack(ctx, { x: 1090, y: 560, s: 0.56, t: tt, light: L, wind: 0.3, pose: 'sit', scarf: false, tilt: -0.08 + 0.02 * Math.sin(tt * 0.7) });
  drawSimit(ctx, { x: 1326, y: 742, s: 0.68, t: tt, light: L, view: 'back', tilt: -0.1 });
  ctx.restore();
};

/* ───────────── 36. SON ───────────── */
export const finale: Draw = (ctx, t, _d) => {
  const tt = twos(t);
  skyNight(ctx, W, H, 1200, 1);
  milky(ctx, 1, -120, -110, W * 1.15, H * 1.15);
  stars(ctx, t, { seed: 27, n: 380 });
  const cs = lettering(ctx, 'SON', W / 2, 640, 420, () => 0, { track: 90 });
  const O = cs[1];
  const f = win(t, 0.9, 1.3, 2.7, 3.0);
  glow(ctx, O[0], O[1], 420, [255, 226, 160], 0.55);
  lettering(ctx, 'SON', W / 2, 640, 420, (i) => seg(t, 3.0 + Math.abs(i - 1) * 0.35, 3.8 + Math.abs(i - 1) * 0.35), { track: 90, sheen: seg(t, 4.1, 5.6) });
  if (f < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - f;
    glint(ctx, O[0], O[1], 210 + 14 * Math.sin(t * 4), 'rgba(255,248,224,.85)', 0.04);
    ctx.translate(O[0], O[1]);
    ctx.rotate(Math.sin(t * 1.4) * 0.1);
    ctx.fillStyle = '#fff8dc';
    ctx.fill(star(0, 0, 56, 26));
    ctx.restore();
  }
  if (f > 0) {
    ctx.save();
    ctx.globalAlpha = f;
    drawZerre(ctx, { x: O[0], y: O[1], s: 1.5 * outBack(clamp(f)), t: tt, mood: t > 1.7 && t < 2.6 ? 'happy' : 'calm', glow: 0.8 });
    ctx.restore();
  }
  if (t > 1.7) scatter(ctx, O[0], O[1], (t - 1.7) / 1.1, { n: 26, R: 300, c: [[255, 240, 190], [255, 255, 255]], size: 11 });
};

/* ───────────── 37. JENERİK ───────────── */
export const credits: Draw = (ctx, t, _d) => {
  const tt = twos(t);
  skyNight(ctx, W, H, 1100, 1);
  milky(ctx, 0.9, -120 - t * 3, -110, W * 1.15, H * 1.15);
  stars(ctx, t, { seed: 27, n: 380, dx: -t * 3 });
  const L = (y: number, s: string, size: number, a: number, c = '#fff', w = 800) => text(ctx, s, W / 2, y + (1 - a) * 14, size, { a, c, w });
  lettering(ctx, 'SON YILDIZ', W / 2, 330, 150, (i) => seg(t, 0.5 + i * 0.05, 1.2 + i * 0.05));
  L(440, 'Ela   ·   Simit   ·   Zerre   ·   Karaltı', 44, seg(t, 1.4, 2.2), '#ffe9c0');
  L(524, 'Her çizgisi, her karesi ve her notası kodla üretildi.', 38, seg(t, 2.4, 3.2), '#dfe2ff', 500);
  L(626, 'İzlediğin için teşekkürler.', 38, seg(t, 3.6, 4.4), '#ffffff', 500);
  // kadro selamı
  const a = seg(t, 1.2, 2.4);
  ctx.save();
  ctx.globalAlpha = a;
  const y = 1016;
  const hop = (k: number) => Math.max(0, Math.sin(tt * 4 + k)) * 14;
  ctx.fillStyle = 'rgba(8,8,34,.4)';
  for (const [x, w] of [[720, 90], [940, 70], [1180, 90]]) ctx.fill(ell(x, y + 4, w, 11));
  drawSimit(ctx, { x: 720, y: y - 168 - hop(0) * 0.3, s: 0.69, t: tt, light: { ...LIGHT.star, side: 1 }, mood: 'happy', view: 'front' });
  drawZerre(ctx, { x: 944, y: y - 74 - hop(1), s: 0.72, t: tt, mood: 'happy', glow: 0.7 });
  drawMini(ctx, { x: 1180, y: y - hop(2) * 0.6, s: 0.92, t: tt, scarf: 1, smile: 1, arms: 0.5 + 0.5 * Math.sin(tt * 4) });
  ctx.restore();
};

