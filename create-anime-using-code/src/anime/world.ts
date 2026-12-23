/** Dünya: gökyüzü, bulutlar, İstanbul silueti, Galata, Kız Kulesi, vapur, deniz ve çatılar. */
import {
  type Ctx,
  type Pt,
  type RGB,
  H,
  TAU,
  W,
  blit,
  blob,
  cel,
  clamp,
  css,
  edge,
  ell,
  glint,
  glow,
  hash,
  hexa,
  ink,
  layer,
  lerp,
  limb,
  makeCanvas,
  mixc,
  mixh,
  noise,
  poly,
  rgb,
  rng,
  smooth,
  vgrad,
} from './core';

export type Mode = 'dusk' | 'night' | 'dead';

/* ════════════ GÖKYÜZÜ ════════════ */
export function skyDusk(ctx: Ctx, w = W, h = H, horizon = 640) {
  ctx.fillStyle = vgrad(ctx, 0, horizon + 60, [
    [0, '#262a6e'],
    [0.22, '#4a3f8f'],
    [0.45, '#8f5299'],
    [0.66, '#dc6b87'],
    [0.84, '#ff9d6c'],
    [1, '#ffd58f'],
  ]);
  ctx.fillRect(0, 0, w, h);
}
export function skyNight(ctx: Ctx, w = W, h = H, horizon = 640, warm = 1) {
  ctx.fillStyle = vgrad(ctx, 0, horizon + 60, [
    [0, '#070a26'],
    [0.35, '#0e1440'],
    [0.7, mixh('#141b4e', '#27276e', warm)],
    [1, mixh('#182057', '#4b3f8e', warm)],
  ]);
  ctx.fillRect(0, 0, w, h);
}

interface S {
  x: number;
  y: number;
  r: number;
  c: RGB;
  p: number;
  f: number;
}
const fields = new Map<string, S[]>();
/** Yıldız alanı. alive(x,y,i) her yıldızın parlaklığını belirler */
export function stars(
  ctx: Ctx,
  t: number,
  o: { seed: number; n: number; w?: number; h?: number; a?: number; dx?: number; dy?: number; k?: number; alive?: (x: number, y: number, i: number) => number },
) {
  const w = o.w ?? W;
  const h = o.h ?? H;
  const key = `${o.seed}-${o.n}-${w}-${h}`;
  let f = fields.get(key);
  if (!f) {
    const r = rng(o.seed);
    f = Array.from({ length: o.n }, () => {
      const m = r();
      return {
        x: r() * w,
        y: r() * h,
        r: 0.7 + 2.5 * m ** 6 + 0.7 * r(),
        c: r() > 0.72 ? ([255, 226, 190] as RGB) : r() > 0.5 ? ([186, 208, 255] as RGB) : ([246, 246, 255] as RGB),
        p: r() * TAU,
        f: 1 + r() * 3,
      };
    });
    fields.set(key, f);
  }
  const A = o.a ?? 1;
  const k = o.k ?? 1;
  ctx.save();
  for (let i = 0; i < f.length; i++) {
    const s = f[i];
    let x = s.x + (o.dx ?? 0);
    let y = s.y + (o.dy ?? 0);
    x = ((x % w) + w) % w;
    y = ((y % h) + h) % h;
    const live = o.alive ? o.alive(x, y, i) : 1;
    const a = A * live * (0.66 + 0.34 * Math.sin(t * s.f + s.p));
    if (a < 0.02) continue;
    const r = s.r * k;
    if (r > 2.1) {
      glint(ctx, x, y, r * 6.5 * (0.7 + 0.3 * Math.sin(t * s.f * 0.7 + s.p)), css(s.c, a * 0.8), 0.07);
      glow(ctx, x, y, r * 8, s.c, a * 0.32);
      ctx.fillStyle = css(s.c, a);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = css(s.c, a);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  ctx.restore();
}

/** Samanyolu dokusu */
export function milky(ctx: Ctx, a = 1, x = 0, y = 0, w = W, h = H) {
  if (a <= 0.01) return;
  const c = layer(
    'milky',
    W,
    H,
    (g) => {
      const r = rng(77);
      const gs = () => (r() + r() + r() - 1.5) / 1.5;
      g.translate(W * 0.52, H * 0.45);
      g.rotate(-0.5);
      g.globalCompositeOperation = 'lighter';
      const cols: RGB[] = [
        [92, 74, 190],
        [60, 110, 210],
        [170, 80, 170],
        [220, 130, 120],
        [80, 150, 200],
      ];
      for (let i = 0; i < 330; i++) {
        const px = (r() * 2 - 1) * 1300;
        const py = gs() * 150 * (1 + 0.35 * Math.sin(px * 0.004));
        const q = cols[Math.floor((0.5 + 0.5 * Math.sin(px * 0.0052 + r() * 1.6)) * 4.99)];
        glow(g, px, py, 46 + r() * 150, q, 0.055 + 0.05 * Math.exp(-((px / 620) ** 2)));
      }
      for (let i = 0; i < 2600; i++) {
        const px = (r() * 2 - 1) * 1350;
        const py = gs() * 230;
        const s = 0.5 + r() ** 4 * 1.8;
        g.fillStyle = css(r() > 0.6 ? [255, 236, 214] : [206, 218, 255], 0.2 + 0.65 * r());
        g.fillRect(px, py, s, s);
      }
      g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 46; i++) {
        const px = (r() * 2 - 1) * 1100;
        const py = gs() * 46 + 18 * Math.sin(px * 0.006);
        const R = 50 + r() * 90;
        const d = g.createRadialGradient(px, py, 0, px, py, R);
        d.addColorStop(0, 'rgba(10,8,40,.2)');
        d.addColorStop(1, 'rgba(10,8,40,0)');
        g.fillStyle = d;
        g.fillRect(px - R, py - R, R * 2, R * 2);
      }
    },
    0.8,
  );
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  blit(ctx, c, x, y, w, h, a);
  ctx.restore();
}

export interface CloudPal {
  hi: string;
  mid: string;
  lo: string;
  rim?: string;
}
export const CLOUD: Record<'dusk' | 'high' | 'night' | 'dread' | 'white', CloudPal> = {
  dusk: { hi: '#ffd9c4', mid: '#ee8f9c', lo: '#8c5a9c', rim: '#fff0cf' },
  high: { hi: '#f7a9a6', mid: '#b56a9e', lo: '#5f4a94', rim: '#ffd3b0' },
  night: { hi: '#3d4690', mid: '#262c6b', lo: '#151a48', rim: '#7f93da' },
  dread: { hi: '#4a2f72', mid: '#2a1a50', lo: '#120b2c', rim: '#8a62d0' },
  white: { hi: '#ffffff', mid: '#dcd6f7', lo: '#a9a0dc', rim: '#ffffff' },
};
/** Kümülüs: tek kütle, içten modelleme, güneş tarafında keskin parlak kenar, eriyen taban */
export function cumulus(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number, p: CloudPal, sun: Pt = [-0.4, -0.5]) {
  const cw = w * 1.3 + 60;
  const ch = h * 1.75 + 60;
  const ox = cw / 2;
  const oy = h * 1.4 + 30;
  const r = rng(seed);
  const n = Math.round(24 + w / 26);
  const big: [number, number, number][] = [];
  const all: [number, number, number][] = [];
  const humps = Array.from({ length: 5 }, () => [r() * 1.5 - 0.75, 0.45 + r() * 0.55, 0.16 + r() * 0.2]);
  for (let i = 0; i < n; i++) {
    const u = ((i + r()) / n) * 2 - 1;
    let e = (1 - u * u) ** 0.8 * 0.36;
    for (const [hx, hh, hw] of humps) e = Math.max(e, hh * Math.exp(-(((u - hx) / hw) ** 2)));
    for (let k = 0; k < 3; k++) {
      const v = (k + r() * 0.8) / 3;
      const pr = h * (0.1 + 0.13 * r()) * (0.55 + 0.7 * e) * (1.15 - 0.4 * v);
      big.push([(u * w) / 2 + (r() - 0.5) * h * 0.1, -e * h * v, pr]);
    }
  }
  for (const [px, py, pr] of big) {
    all.push([px, py, pr]);
    for (let k = 0; k < 6; k++) {
      const an = Math.PI * (1.02 + 0.96 * r());
      const q = pr * (0.22 + 0.3 * r());
      all.push([px + Math.cos(an) * pr * 0.9, py + Math.sin(an) * pr * 0.88, q]);
    }
  }
  const mask = (dx: number, dy: number, col: string) => {
    const c = makeCanvas(cw, ch);
    const g = c.getContext('2d')!;
    g.translate(ox + dx, oy + dy);
    g.fillStyle = col;
    for (const [px, py, pr] of all) {
      g.beginPath();
      g.arc(px, py, pr, 0, TAU);
      g.fill();
    }
    g.fillRect(-w * 0.44, -h * 0.1, w * 0.88, h * 0.24);
    return c;
  };
  const c = mask(0, 0, '#fff');
  const g = c.getContext('2d')!;
  g.globalCompositeOperation = 'source-in';
  const vg = g.createLinearGradient(0, -h * 1.05, 0, h * 0.2);
  vg.addColorStop(0, p.hi);
  vg.addColorStop(0.45, p.mid);
  vg.addColorStop(1, p.lo);
  g.fillStyle = vg;
  g.fillRect(-ox, -oy, cw, ch);
  g.globalCompositeOperation = 'source-atop';
  const soft = (px: number, py: number, pr: number, col: string, al: number) => {
    const q = g.createRadialGradient(px, py, 0, px, py, pr);
    q.addColorStop(0, hexa(col, al));
    q.addColorStop(0.55, hexa(col, al * 0.6));
    q.addColorStop(1, hexa(col, 0));
    g.fillStyle = q;
    g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  };
  big.sort((m, q) => m[1] - q[1]);
  for (const [px, py, pr] of big) {
    const lift = clamp(-py / h);
    soft(px - sun[0] * pr * 0.9, py - sun[1] * pr * 1.1, pr * 1.25, p.lo, 0.34);
    soft(px + sun[0] * pr * 0.6, py + sun[1] * pr * 0.7, pr * 0.95, p.hi, 0.3 + 0.5 * lift);
  }
  // keskin ışıklı kenar
  if (p.rim) {
    const e = mask(0, 0, p.rim);
    const eg = e.getContext('2d')!;
    eg.setTransform(1, 0, 0, 1, 0, 0);
    eg.globalCompositeOperation = 'destination-out';
    eg.drawImage(mask(0, 0, '#000'), -sun[0] * 9, -sun[1] * 9);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 0.8;
    g.drawImage(e, 0, 0);
    g.globalAlpha = 1;
    g.translate(ox, oy);
  }
  g.globalCompositeOperation = 'destination-out';
  const d = g.createLinearGradient(0, -h * 0.2, 0, h * 0.14);
  d.addColorStop(0, 'rgba(0,0,0,0)');
  d.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = d;
  g.fillRect(-ox, -h * 0.2, cw, h * 2);
  ctx.drawImage(c, x - ox, y - oy);
}
/** İnce tüy bulutlar */
export function cirrus(ctx: Ctx, seed: number, y0: number, y1: number, col: string, a: number, w = W) {
  const r = rng(seed);
  for (let i = 0; i < 26; i++) {
    const y = lerp(y0, y1, r());
    const x = r() * w;
    const l = 160 + r() * 520;
    const pts: Pt[] = [];
    for (let k = 0; k <= 5; k++) pts.push([x + (l * k) / 5, y - k * 4 + Math.sin(k * 0.9 + i) * 4]);
    const th = 3 + 13 * r() ** 2;
    ink(ctx, pts, (u) => th * Math.sin(Math.PI * u) ** 1.4 + 0.3, hexa(col, a * (0.2 + 0.5 * r())));
  }
}

/* ════════════ ŞEHİR ════════════ */
interface CityPal {
  wall: [string, string];
  roof: [string, string];
  shade: string;
  win: string;
  edge: string;
  edgeA: number;
  haze: string;
}
const FAR: Record<Mode, CityPal> = {
  dusk: { wall: ['#a8688f', '#c67e92'], roof: ['#84507f', '#9c5c82'], shade: '#7c4a82', win: '#8d587f', edge: '#ffc08a', edgeA: 0.55, haze: '#d98290' },
  night: { wall: ['#1d2257', '#282c68'], roof: ['#161a48', '#1f2356'], shade: '#141742', win: '#12153c', edge: '#7e93dc', edgeA: 0.22, haze: '#2f3278' },
  dead: { wall: ['#0f1130', '#15183c'], roof: ['#0b0d28', '#101231'], shade: '#0a0b24', win: '#080a1f', edge: '#5d4f9c', edgeA: 0.16, haze: '#171a44' },
};
const NEAR: Record<Mode, CityPal> = {
  dusk: { wall: ['#8a5278', '#c27a80'], roof: ['#7a3b58', '#a64f5a'], shade: '#5c3566', win: '#56305e', edge: '#ffbe7d', edgeA: 0.8, haze: '#a65f84' },
  night: { wall: ['#262758', '#38356f'], roof: ['#221b4a', '#33265a'], shade: '#16163e', win: '#12123a', edge: '#8ea4ea', edgeA: 0.3, haze: '#25275e' },
  dead: { wall: ['#121231', '#1a1a40'], roof: ['#0f0c28', '#171232'], shade: '#0b0a24', win: '#08081d', edge: '#6a58ac', edgeA: 0.2, haze: '#12122f' },
};
const LIT = ['#ffd58a', '#ffc36b', '#ffe6b0', '#ffb45c', '#fff1cf'];

function houses(
  ctx: Ctx,
  o: { slope?: number; seed: number; x0: number; x1: number; rows: number; top: (x: number) => number; bottom: number; size: number; pal: CityPal; lights?: boolean; litP: number },
) {
  const r = rng(o.seed);
  for (let q = 0; q < o.rows; q++) {
    const v = q / Math.max(1, o.rows - 1);
    const sz = o.size * lerp(0.62, 1.2, v);
    let x = o.x0 + (o.slope ?? 0) * (1 - v) - r() * sz;
    while (x < o.x1) {
      const w = sz * (0.75 + r() * 0.95);
      const h = sz * (0.95 + r() * 1.35);
      const y = lerp(o.top(x + w / 2), o.bottom, v ** 0.92) + (r() - 0.5) * sz * 0.4;
      const k = r();
      const type = r();
      const br = r();
      const nx = Math.max(1, Math.floor(w / (sz * 0.3)));
      const ny = Math.max(1, Math.floor(h / (sz * 0.36)));
      if (!o.lights) {
        const wall = mixc(rgb(o.pal.wall[0]), rgb(o.pal.wall[1]), k);
        const deep = o.bottom - y + h + 40;
        ctx.fillStyle = css(mixc(wall, rgb(o.pal.haze), 0.3 * (1 - v)));
        ctx.fillRect(x, y - h, w, deep);
        ctx.fillStyle = css(rgb(o.pal.shade), 0.42);
        ctx.fillRect(x + w * 0.7, y - h, w * 0.3, deep);
        // çatı
        const rf = css(mixc(rgb(o.pal.roof[0]), rgb(o.pal.roof[1]), br));
        const ov = sz * 0.07;
        if (type < 0.62) {
          const rh = sz * (0.26 + 0.2 * br);
          const a = type < 0.3 ? [x + w * 0.5, x + w * 0.5] : [x + w * 0.2, x + w * 0.8];
          ctx.fillStyle = rf;
          ctx.fill(poly([[x - ov, y - h], [a[0], y - h - rh], [a[1], y - h - rh], [x + w + ov, y - h]]));
          ctx.strokeStyle = hexa(o.pal.edge, o.pal.edgeA);
          ctx.lineWidth = Math.max(1, sz * 0.045);
          ctx.beginPath();
          ctx.moveTo(x - ov, y - h);
          ctx.lineTo(a[0], y - h - rh);
          ctx.lineTo(a[1], y - h - rh);
          ctx.stroke();
          if (br > 0.6) {
            ctx.fillStyle = rf;
            ctx.fillRect(a[0] + sz * 0.1, y - h - rh - sz * 0.2, sz * 0.13, sz * 0.36);
          }
        } else {
          ctx.fillStyle = rf;
          ctx.fillRect(x - ov, y - h - sz * 0.08, w + ov * 2, sz * 0.1);
          ctx.fillStyle = hexa(o.pal.edge, o.pal.edgeA * 0.8);
          ctx.fillRect(x - ov, y - h - sz * 0.1, w + ov * 2, Math.max(1, sz * 0.03));
          if (br > 0.55) {
            ctx.strokeStyle = rf;
            ctx.lineWidth = Math.max(1, sz * 0.03);
            ctx.beginPath();
            ctx.moveTo(x + w * 0.4, y - h);
            ctx.lineTo(x + w * 0.4, y - h - sz * 0.5);
            ctx.moveTo(x + w * 0.4 - sz * 0.14, y - h - sz * 0.42);
            ctx.lineTo(x + w * 0.4 + sz * 0.14, y - h - sz * 0.42);
            ctx.stroke();
          }
        }
        ctx.fillStyle = hexa(o.pal.edge, o.pal.edgeA * 0.5);
        ctx.fillRect(x, y - h, Math.max(1, sz * 0.04), h);
      }
      const ww = (w / nx) * 0.42;
      const wh = (h / ny) * 0.46;
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < ny; j++) {
          const lit = r() < o.litP;
          const c = LIT[(r() * LIT.length) | 0];
          const wx = x + (w / nx) * (i + 0.5) - ww / 2;
          const wy = y - h + (h / ny) * (j + 0.5) - wh / 2 + sz * 0.05;
          if (o.lights) {
            if (lit) {
              ctx.fillStyle = c;
              ctx.fillRect(wx, wy, ww, wh);
              if (sz > 26) {
                ctx.fillStyle = hexa(c, 0.16);
                ctx.fillRect(wx - ww * 0.7, wy - wh * 0.6, ww * 2.4, wh * 2.2);
              }
            }
          } else {
            ctx.fillStyle = hexa(o.pal.win, 0.75);
            ctx.fillRect(wx, wy, ww, wh);
          }
        }
      x += w * (0.86 + r() * 0.2);
    }
  }
}

export function mosque(ctx: Ctx, x: number, y: number, s: number, fill: string, rim: string, min = 4) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = fill;
  const dome = (cx: number, by: number, rx: number, ry: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - rx, by);
    ctx.bezierCurveTo(cx - rx, by - ry * 0.95, cx - rx * 0.42, by - ry, cx, by - ry * 1.12);
    ctx.bezierCurveTo(cx + rx * 0.42, by - ry, cx + rx, by - ry * 0.95, cx + rx, by);
    ctx.closePath();
    ctx.fill();
  };
  const xs = min === 6 ? [-128, -92, -58, 58, 92, 128] : [-116, -80, 80, 116];
  xs.forEach((mx, i) => {
    const h = i === 0 || i === xs.length - 1 ? 138 : 176;
    ctx.fillRect(mx - 3.4, -h, 6.8, h);
    ctx.fillRect(mx - 6, -h * 0.72, 12, 5);
    ctx.fillRect(mx - 5.6, -h * 0.9, 11.2, 4.4);
    ctx.fill(poly([[mx - 4.6, -h], [mx, -h - 32], [mx + 4.6, -h]]));
  });
  ctx.fillRect(-104, -34, 208, 60);
  ctx.fillRect(-64, -62, 128, 40);
  dome(-78, -33, 22, 17);
  dome(78, -33, 22, 17);
  dome(-44, -56, 30, 26);
  dome(44, -56, 30, 26);
  ctx.fillRect(-42, -80, 84, 26);
  dome(0, -78, 46, 46);
  ctx.fillRect(-1.2, -144, 2.4, 18);
  // güneş alan kenar
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-46, -78);
  ctx.bezierCurveTo(-46, -122, -19, -124, 0, -130);
  ctx.moveTo(-74, -56);
  ctx.bezierCurveTo(-74, -80, -57, -82, -46, -84);
  xs.forEach((mx, i) => {
    const h = i === 0 || i === xs.length - 1 ? 138 : 176;
    ctx.moveTo(mx - 3, -34);
    ctx.lineTo(mx - 3, -h);
  });
  ctx.stroke();
  ctx.restore();
}

export function galata(ctx: Ctx, x: number, y: number, s: number, m: Mode, lights = false) {
  const P = {
    dusk: { a: '#d9918a', b: '#7d4a78', c: '#5a3466', roof: '#6b4a86', roofL: '#c9808e', line: '#4a2858', win: '#4a2858' },
    night: { a: '#4b4a8c', b: '#2b2a64', c: '#1b1b48', roof: '#22265c', roofL: '#5c69b4', line: '#12123a', win: '#0f0f34' },
    dead: { a: '#24234e', b: '#16163a', c: '#0d0d28', roof: '#10122e', roofL: '#37346c', line: '#08081e', win: '#07071a' },
  }[m];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const cyl = (x0: number, x1: number, y0: number, y1: number, tw = 0) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, P.a);
    g.addColorStop(0.32, mixh(P.a, P.b, 0.55));
    g.addColorStop(0.7, P.b);
    g.addColorStop(1, P.c);
    ctx.fillStyle = g;
    ctx.fill(poly([[x0 + tw, y1], [x1 - tw, y1], [x1, y0], [x0, y0]]));
  };
  if (!lights) {
    cyl(-47, 47, 40, -206, 2);
    // taş dokusu
    const r = rng(5);
    for (let i = 0; i < 150; i++) {
      const u = r() * 2 - 1;
      const yy = 30 - r() * 232;
      ctx.fillStyle = r() > 0.5 ? hexa(P.a, 0.22) : hexa(P.c, 0.3);
      ctx.fillRect(u * 44 - 5, yy, 5 + r() * 8, 3 + r() * 2);
    }
    // konsol halkası
    cyl(-55, 55, -206, -222);
    ctx.fillStyle = P.line;
    for (let i = 0; i < 13; i++) {
      const u = -1 + (i / 12) * 2;
      ctx.fill(ell(Math.sin(u * 1.4) * 53, -204, 3.6, 7));
    }
    cyl(-49, 49, -222, -258);
    cyl(-57, 57, -258, -266);
    cyl(-42, 42, -266, -292);
    cyl(-51, 51, -292, -298);
    // korkuluk
    ctx.strokeStyle = P.line;
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= 18; i++) {
      const u = Math.sin((-1 + (i / 18) * 2) * 1.45);
      ctx.beginPath();
      ctx.moveTo(u * 56, -258);
      ctx.lineTo(u * 56, -270);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-57, -270);
    ctx.lineTo(57, -270);
    ctx.stroke();
    // külah
    const g = ctx.createLinearGradient(-52, 0, 52, 0);
    g.addColorStop(0, P.roofL);
    g.addColorStop(0.45, P.roof);
    g.addColorStop(1, P.c);
    ctx.fillStyle = g;
    ctx.fill(poly([[-52, -297], [-4, -398], [4, -398], [52, -297]]));
    ctx.strokeStyle = hexa(P.line, 0.6);
    ctx.lineWidth = 1.2;
    for (const u of [-0.6, -0.25, 0.12, 0.5, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(u * 52, -297);
      ctx.lineTo(0, -398);
      ctx.stroke();
    }
    ctx.fillStyle = P.roof;
    ctx.fillRect(-2, -424, 4, 30);
    ctx.fill(ell(0, -404, 4.4, 4.4));
    ctx.fill(ell(0, -426, 3, 5));
  }
  const winC = lights ? '#ffd58a' : P.win;
  ctx.fillStyle = winC;
  const arch = (cx: number, cy: number, w: number, h: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - w, cy + h);
    ctx.lineTo(cx - w, cy);
    ctx.arc(cx, cy, w, Math.PI, 0);
    ctx.lineTo(cx + w, cy + h);
    ctx.fill();
  };
  for (let i = 0; i < 7; i++) {
    const u = Math.sin((-1 + (i / 6) * 2) * 1.3);
    const q = 0.5 + 0.5 * Math.cos((-1 + (i / 6) * 2) * 1.2);
    arch(u * 46, -244, 4.4 * q + 0.6, 13);
    arch(u * 39, -282, 3.6 * q + 0.6, 10);
  }
  for (const [u, yy] of [[-0.45, -150], [0.2, -176], [-0.1, -110], [0.5, -120], [-0.5, -70], [0.3, -58], [-0.05, -20]] as Pt[]) arch(u * 46, yy, 3.2, 9);
  if (lights) {
    glow(ctx, 0, -240, 120, [255, 190, 100], 0.4);
    glow(ctx, 0, -100, 110, [255, 160, 90], 0.2);
  }
  ctx.restore();
}

/** Uzak yaka: Tarihî Yarımada. Genişlik 2600, ufuk y=640 */
export const FAR_W = 2600;
const farTop = (x: number) => 596 - 26 * Math.sin(x * 0.0032 + 0.6) - 15 * Math.sin(x * 0.0081) - (x > 1500 ? (x - 1500) * 0.012 : 0);
export function farShore(ctx: Ctx, m: Mode, x = 0, y = 0, a = 1, k = 1) {
  const c = layer(`far-${m}`, FAR_W, 700, (g) => {
    const p = FAR[m];
    const hill = new Path2D();
    hill.moveTo(0, 660);
    for (let i = 0; i <= FAR_W; i += 20) hill.lineTo(i, farTop(i) + 6);
    hill.lineTo(FAR_W, 660);
    hill.closePath();
    g.fillStyle = p.haze;
    g.fill(hill);
    const f = mixh(p.wall[0], p.haze, 0.15);
    const rm = hexa(p.edge, p.edgeA + 0.2);
    mosque(g, 520, farTop(520) + 12, 1.02, f, rm);
    mosque(g, 1010, farTop(1010) + 12, 0.94, f, rm, 6);
    mosque(g, 1330, farTop(1330) + 14, 0.72, f, rm);
    mosque(g, 2060, farTop(2060) + 12, 0.62, f, rm);
    houses(g, { seed: 11, x0: 0, x1: FAR_W, rows: 5, top: (q) => farTop(q) + 14, bottom: 648, size: 17, pal: p, litP: 0.4 });
    g.fillStyle = vgrad(g, 540, 660, [
      [0, hexa(p.haze, 0)],
      [1, hexa(p.haze, 0.75)],
    ]);
    g.globalCompositeOperation = 'source-atop';
    g.fillRect(0, 540, FAR_W, 130);
  });
  blit(ctx, c, x, y, FAR_W * k, 700 * k, a);
}
export function farLights(ctx: Ctx, x = 0, y = 0, a: number | ((u: number) => number) = 1, k = 1) {
  const c = layer('far-lights', FAR_W, 700, (g) =>
    houses(g, { seed: 11, x0: 0, x1: FAR_W, rows: 5, top: (q) => farTop(q) + 14, bottom: 648, size: 17, pal: FAR.night, lights: true, litP: 0.4 }),
  );
  strips(ctx, c, x, y, FAR_W * k, 700 * k, a);
}
/** Yakın yaka: Galata sırtı. Genişlik 1500 */
export const NEAR_W = 1500;
const nearTop = (x: number) => 770 - 300 * smooth(clamp((x + 60) / 640)) - 34 * Math.sin(x * 0.006) - (x > 800 ? (x - 800) * 0.05 : 0);
export function nearShore(ctx: Ctx, m: Mode, x = 0, y = 0, a = 1, k = 1) {
  const c = layer(`near-${m}`, NEAR_W, 1080, (g) => {
    const p = NEAR[m];
    galata(g, 560, nearTop(560) + 34, 1.02, m);
    houses(g, { seed: 23, x0: 10, slope: 210, x1: NEAR_W, rows: 9, top: (q) => nearTop(q) + 34, bottom: 838, size: 40, pal: p, litP: 0.3 });
    // rıhtım
    g.clearRect(0, 846, NEAR_W, 300);
    g.fillStyle = p.shade;
    g.fill(poly([[-10, 846], [NEAR_W, 846], [NEAR_W, 862], [26, 862]]));
    g.fillStyle = hexa(p.edge, p.edgeA);
    g.fillRect(0, 844, NEAR_W, 3);
  });
  blit(ctx, c, x, y, NEAR_W * k, 1080 * k, a);
}
export function nearLights(ctx: Ctx, x = 0, y = 0, a: number | ((u: number) => number) = 1, k = 1) {
  const c = layer('near-lights', NEAR_W, 1080, (g) => {
    galata(g, 560, nearTop(560) + 34, 1.02, 'night', true);
    // önündeki evler kulenin ışığını kessin
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    g.beginPath();
    g.moveTo(400, 900);
    for (let i = 400; i < 740; i += 20) g.lineTo(i, nearTop(i) + 6);
    g.lineTo(740, 900);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    houses(g, { seed: 23, x0: 10, slope: 210, x1: NEAR_W, rows: 9, top: (q) => nearTop(q) + 34, bottom: 838, size: 40, pal: NEAR.night, lights: true, litP: 0.3 });
    g.clearRect(0, 846, NEAR_W, 300);
    // sahil lambaları ve suya düşen ışıklar
    for (let i = 0; i < 24; i++) {
      const q = 34 + i * 63;
      glow(g, q, 838, 30, [255, 206, 130], 0.6);
      g.fillStyle = '#ffe9b8';
      g.fillRect(q - 2, 834, 4, 6);
      for (let k = 0; k < 9; k++) {
        g.fillStyle = hexa(LIT[(i + k) % LIT.length], 0.42 * (1 - k / 9));
        g.fillRect(q - 11 + hash(i * 9 + k) * 12, 866 + k * 9, 8 + 14 * hash(i + k * 3), 2.4);
      }
    }
  });
  strips(ctx, c, x, y, NEAR_W * k, 1080 * k, a);
}
/** Işıkların dalga dalga sönmesi/yanması için dikey şeritler */
function strips(ctx: Ctx, c: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number | ((u: number) => number)) {
  if (typeof a === 'number') return blit(ctx, c, x, y, w, h, a);
  const n = 40;
  const g = ctx.globalAlpha;
  for (let i = 0; i < n; i++) {
    const v = clamp(a((i + 0.5) / n));
    if (v < 0.02) continue;
    ctx.globalAlpha = g * v;
    ctx.drawImage(c, (c.width * i) / n, 0, c.width / n, c.height, x + (w * i) / n, y, w / n, h);
  }
  ctx.globalAlpha = g;
}

export function bridge(ctx: Ctx, x0: number, x1: number, y: number, h: number, col: string, a = 1, lights = 0, t = 0) {
  ctx.save();
  ctx.globalAlpha *= a;
  const w = x1 - x0;
  const tx = [x0 + w * 0.24, x0 + w * 0.76];
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.fillRect(x0, y - 3, w, 5);
  for (const q of tx) {
    ctx.fillRect(q - 5, y - h, 4, h + 26);
    ctx.fillRect(q + 3, y - h, 4, h + 26);
    for (const v of [0.1, 0.45, 0.78]) ctx.fillRect(q - 5, y - h * (1 - v), 12, 3);
  }
  const cable = (u: number) => {
    const xx = x0 + w * u;
    if (u < 0.24) return [xx, lerp(y - 4, y - h, (u / 0.24) ** 1.5)] as Pt;
    if (u > 0.76) return [xx, lerp(y - 4, y - h, ((1 - u) / 0.24) ** 1.5)] as Pt;
    const v = (u - 0.5) / 0.26;
    return [xx, lerp(y - 12, y - h, v * v)] as Pt;
  };
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const q = cable(i / 60);
    if (i) ctx.lineTo(q[0], q[1]);
    else ctx.moveTo(q[0], q[1]);
  }
  ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 3; i < 58; i++) {
    const q = cable(i / 60);
    ctx.moveTo(q[0], q[1]);
    ctx.lineTo(q[0], y);
  }
  ctx.stroke();
  if (lights > 0)
    for (let i = 0; i <= 60; i += 1) {
      const q = cable(i / 60);
      const f = 0.7 + 0.3 * Math.sin(t * 2 + i);
      ctx.fillStyle = hexa(i % 2 ? '#ff9bc8' : '#ffd9a0', lights * f);
      ctx.fillRect(q[0] - 1.6, q[1] - 1.6, 3.2, 3.2);
    }
  ctx.restore();
}

/* ════════════ KIZ KULESİ ════════════ */
export function kizKulesi(ctx: Ctx, x: number, y: number, s: number, m: Mode | 'lit', lamp = 0, t = 0) {
  const P = {
    dusk: { w: '#ffd9c4', ws: '#b9748c', roof: '#b4525a', dome: '#7a6a98', rock: '#5b3a5e', quay: '#c08a90', line: '#4a2546', win: '#6b3a5e' },
    night: { w: '#7f86c4', ws: '#434788', roof: '#4d2f62', dome: '#343b7c', rock: '#14163c', quay: '#4a4f92', line: '#0f1034', win: '#1a1a4a' },
    dead: { w: '#4a4884', ws: '#25244f', roof: '#2c1d44', dome: '#1f2150', rock: '#0a0a22', quay: '#2a2a5a', line: '#080820', win: '#0c0c28' },
    lit: { w: '#fff0d2', ws: '#a07fa8', roof: '#c25a5c', dome: '#8a86c0', rock: '#2a2458', quay: '#d8b8b4', line: '#3a2048', win: '#ffcf7a' },
  }[m];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const LW = 2.2;
  const box = (x0: number, x1: number, y0: number, y1: number) => {
    const p = poly([[x0, y1], [x1, y1], [x1, y0], [x0, y0]]);
    cel(ctx, p, P.w, P.line, LW);
    ctx.fillStyle = P.ws;
    ctx.fillRect(lerp(x0, x1, 0.64), y1 + 1, (x1 - x0) * 0.36 - 1, y0 - y1 - 1);
  };
  // kayalık ve rıhtım
  const rock = blob([[-250, 8], [-226, -14], [-180, -24], [-60, -22], [60, -24], [190, -22], [234, -12], [256, 8], [200, 20], [0, 24], [-200, 20]]);
  cel(ctx, rock, P.rock, P.line, LW);
  for (let i = 0; i < 16; i++) {
    const rx = -230 + i * 31 + hash(i) * 12;
    const q = blob([[rx - 18, 10], [rx - 12, -8 - hash(i + 3) * 10], [rx + 6, -12 - hash(i + 5) * 9], [rx + 20, 8]]);
    cel(ctx, q, mixh(P.rock, P.quay, 0.18 + 0.2 * hash(i + 8)), P.line, 1.4);
  }
  cel(ctx, poly([[-204, -38], [206, -38], [212, -14], [-210, -14]]), P.quay, P.line, LW);
  ctx.fillStyle = hexa(P.ws, 0.55);
  ctx.fillRect(-208, -26, 418, 12);
  // alçak yapı
  box(-160, 122, -38, -98);
  cel(ctx, poly([[-172, -97], [-146, -124], [108, -124], [134, -97]]), P.roof, P.line, LW);
  for (let i = 0; i < 13; i++) ink(ctx, [[-152 + i * 21, -122], [-160 + i * 22.6, -99]], 1.6, hexa(P.line, 0.5));
  const arch = (cx: number, cy: number, w: number, h: number) => {
    const p = new Path2D();
    p.moveTo(cx - w, cy + h);
    p.lineTo(cx - w, cy);
    p.arc(cx, cy, w, Math.PI, 0);
    p.lineTo(cx + w, cy + h);
    p.closePath();
    cel(ctx, p, P.win, P.line, 1.4);
  };
  for (const wx of [-138, -108, -78, 66, 96]) arch(wx, -74, 7.5, 18);
  // kule
  box(-44, 46, -38, -262);
  ctx.fillStyle = hexa(P.ws, 0.5);
  for (let i = 0; i < 11; i++) {
    ctx.fillRect(-43, -52 - i * 20, i % 2 ? 9 : 13, 9);
    ctx.fillRect(i % 2 ? 36 : 32, -52 - i * 20, 12, 9);
  }
  for (const wy of [-226, -178, -130]) {
    arch(-16, wy, 7, 17);
    arch(16, wy, 7, 17);
  }
  arch(0, -78, 13, 38);
  // korniş + balkon
  cel(ctx, poly([[-56, -262], [58, -262], [66, -276], [-64, -276]]), P.w, P.line, LW);
  ctx.strokeStyle = P.line;
  ctx.lineWidth = 1.8;
  for (let i = 0; i <= 13; i++) {
    const q = -62 + i * 9.7;
    ctx.beginPath();
    ctx.moveTo(q, -276);
    ctx.lineTo(q, -299);
    ctx.stroke();
  }
  ink(ctx, [[-66, -299], [0, -300], [68, -299]], () => 4, P.line);
  // fener odası
  const lr = poly([[-32, -276], [34, -276], [32, -338], [-30, -338]]);
  const lg = ctx.createLinearGradient(0, -338, 0, -276);
  const off = mixh(P.win, P.line, 0.3);
  lg.addColorStop(0, mixh('#1a1a4a', '#fff6cf', lamp));
  lg.addColorStop(1, mixh('#26265c', '#ffcf6a', lamp));
  cel(ctx, lr, lamp > 0.01 ? lg : off, P.line, LW);
  for (const q of [-16, 1, 18]) ink(ctx, [[q, -276], [q, -338]], () => 2.4, P.line);
  // kubbe
  cel(ctx, poly([[-40, -338], [42, -338], [38, -348], [-36, -348]]), P.w, P.line, LW);
  const dm = new Path2D();
  dm.moveTo(-34, -348);
  dm.bezierCurveTo(-34, -376, -14, -386, -7, -400);
  dm.lineTo(9, -400);
  dm.bezierCurveTo(16, -386, 36, -376, 36, -348);
  dm.closePath();
  cel(ctx, dm, P.dome, P.line, LW);
  edge(ctx, dm, -9, 3, hexa(P.line, 0.35));
  cel(ctx, poly([[-6, -400], [8, -400], [6, -414], [-4, -414]]), P.w, P.line, LW * 0.8);
  ink(ctx, [[1, -412], [1, -470]], () => 2.6, P.line);
  ctx.fillStyle = P.dome;
  ctx.fill(ell(1, -472, 4, 5));
  if (lamp > 0.01) {
    const f = 1 + 0.05 * Math.sin(t * 9);
    glow(ctx, 1, -308, 360 * lamp * f, [255, 206, 110], 0.42 * lamp);
    glow(ctx, 1, -308, 84 * f, [255, 246, 210], 0.9 * lamp);
  }
  ctx.restore();
}

/* ════════════ DENİZ ════════════ */
export interface Shine {
  x: number;
  w: number;
  c: RGB;
  a: number;
}
export function sea(
  ctx: Ctx,
  t: number,
  o: { y0: number; y1?: number; top: string; mid?: string; bot: string; wave: RGB; wa: number; n?: number; shines?: Shine[]; x0?: number; x1?: number },
) {
  const y1 = o.y1 ?? H + 40;
  const x0 = o.x0 ?? -60;
  const x1 = o.x1 ?? W + 60;
  ctx.fillStyle = vgrad(ctx, o.y0, y1, [
    [0, o.top],
    [0.4, o.mid ?? mixh(o.top, o.bot, 0.55)],
    [1, o.bot],
  ]);
  ctx.fillRect(x0, o.y0, x1 - x0, y1 - o.y0);
  const n = o.n ?? 230;
  for (let i = 0; i < n; i++) {
    const v = hash(i * 1.37) ** 1.7;
    const y = o.y0 + 3 + v * (y1 - o.y0);
    const l = lerp(12, 170, v) * (0.5 + hash(i + 3));
    const sp = (hash(i + 7) - 0.5) * 26;
    const x = x0 + ((((hash(i + 11) * (x1 - x0) + t * sp) % (x1 - x0)) + (x1 - x0)) % (x1 - x0));
    const f = 0.5 + 0.5 * Math.sin(t * (1.2 + hash(i + 2) * 2) + i);
    ctx.fillStyle = css(o.wave, o.wa * f * (0.35 + 0.65 * v));
    ctx.beginPath();
    ctx.ellipse(x, y, l / 2, lerp(0.8, 3.6, v), 0, 0, TAU);
    ctx.fill();
  }
  if (o.shines) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of o.shines) {
      const q = Math.round(26 + s.w * 0.22);
      for (let i = 0; i < q; i++) {
        const v = ((i + hash(i + s.x)) / q) ** 1.35;
        const y = o.y0 + 2 + v * (y1 - o.y0);
        const sp = s.w * (0.2 + v * 0.95);
        const f = Math.sin(t * (2 + hash(i) * 3) + i * 2.4);
        const x = s.x + (hash(i * 2.3 + s.x) - 0.5) * sp + Math.sin(t * 1.3 + i) * 5;
        const l = lerp(8, s.w * 0.62, v) * (0.35 + 0.65 * hash(i + 21));
        ctx.fillStyle = css(s.c, s.a * (0.4 + 0.6 * Math.max(0, f)) * (1 - v * 0.55));
        ctx.beginPath();
        ctx.ellipse(x, y, l / 2, lerp(1, 4.6, v), 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

/* ════════════ VAPUR VE MARTI ════════════ */
export function ferry(ctx: Ctx, x: number, y: number, s: number, t: number, m: 'dusk' | 'night' = 'dusk', lights = 0.8) {
  const D = m === 'dusk';
  const w = D ? '#ffe9dc' : '#7f86bd';
  const ws = D ? '#c58a9c' : '#474b8a';
  const hull = D ? '#5a3a66' : '#1c1f4f';
  const line = D ? '#4a2850' : '#10123a';
  const bob = Math.sin(t * 1.1) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  ctx.rotate(Math.sin(t * 0.9) * 0.006);
  // duman
  for (let i = 0; i < 9; i++) {
    const q = (t * 0.22 + i / 9) % 1;
    const r = 8 + q * 40;
    ctx.fillStyle = hexa(D ? '#6e4a7c' : '#2a2c62', 0.42 * (1 - q));
    ctx.beginPath();
    ctx.arc(30 + q * 170, -172 - q * 62 - Math.sin(q * 7 + i) * 6, r, 0, TAU);
    ctx.fill();
  }
  cel(ctx, blob([[-226, -40], [-206, -4], [-190, 6], [196, 6], [212, -4], [236, -46], [196, -40], [0, -36]]), hull, line, 2.4);
  ctx.fillStyle = D ? '#e2505a' : '#5a2f6c';
  ctx.fillRect(-196, -9, 398, 5);
  const deck = (a: number, b: number, y0: number, y1: number, n: number) => {
    const p = poly([[a, y1], [b, y1], [b, y0], [a, y0]]);
    cel(ctx, p, w, line, 2.4);
    ctx.fillStyle = ws;
    ctx.fillRect(a + 1, lerp(y1, y0, 0.72), b - a - 2, (y0 - y1) * 0.28);
    for (let i = 0; i < n; i++) {
      const q = a + ((b - a) * (i + 0.5)) / n;
      ctx.fillStyle = lights > 0 ? mixh('#5a3a66', '#ffd58a', lights) : '#26285e';
      ctx.fillRect(q - 5, y1 + 7, 10, 12);
    }
  };
  deck(-196, 200, -38, -72, 22);
  deck(-168, 160, -72, -106, 18);
  cel(ctx, poly([[-150, -106], [-92, -106], [-98, -134], [-144, -134]]), w, line, 2.4);
  ctx.fillStyle = lights > 0 ? mixh('#5a3a66', '#ffe0a0', lights) : '#26285e';
  ctx.fillRect(-140, -128, 40, 11);
  ctx.fillStyle = line;
  ctx.fillRect(-168, -111, 330, 3.4);
  // baca
  cel(ctx, poly([[4, -106], [52, -106], [48, -172], [10, -172]]), D ? '#f5b53f' : '#7a6a4c', line, 2.4);
  ctx.fillStyle = line;
  ctx.fillRect(9, -174, 40, 14);
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(19, -148);
  ctx.lineTo(39, -122);
  ctx.moveTo(39, -148);
  ctx.lineTo(19, -122);
  ctx.stroke();
  ink(ctx, [[110, -106], [110, -186]], () => 3, line);
  ink(ctx, [[110, -182], [200, -72]], () => 1.2, line);
  if (lights > 0) glow(ctx, 0, -70, 280, [255, 200, 120], 0.22 * lights);
  // köpük
  for (let i = 0; i < 16; i++) {
    const q = hash(i) * 1;
    ctx.fillStyle = hexa(D ? '#fff0de' : '#9aa6e0', 0.5 * (0.5 + 0.5 * Math.sin(t * 4 + i)));
    ctx.beginPath();
    ctx.ellipse(-206 + q * 440, 8 + hash(i + 4) * 7, 12 + hash(i + 2) * 22, 2, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function gull(ctx: Ctx, x: number, y: number, s: number, ph: number, body = '#fff6ee', tip = '#5a3a66', rot = 0) {
  const f = Math.sin(ph);
  ctx.save();
  ctx.translate(x, y - f * 5 * s);
  ctx.rotate(rot);
  ctx.scale(s, s);
  for (const d of [1, -1]) {
    const w = new Path2D();
    const ey = -26 * f - 8;
    const ty = -30 * f + 14 * (1 - Math.abs(f)) - 4;
    w.moveTo(-d * 2, -4);
    w.quadraticCurveTo(d * 22, ey - 8, d * 40, ey);
    w.quadraticCurveTo(d * 64, (ey + ty) / 2 - 7, d * 88, ty);
    w.quadraticCurveTo(d * 60, (ey + ty) / 2 + 8, d * 38, ey + 13);
    w.quadraticCurveTo(d * 18, ey + 15, d * 4, 6);
    w.closePath();
    ctx.fillStyle = d > 0 ? body : mixh(body, tip, 0.2);
    ctx.fill(w);
    ctx.save();
    ctx.clip(w);
    ctx.fillStyle = tip;
    ctx.fillRect(d > 0 ? 70 : -96, -60, 26, 110);
    ctx.restore();
  }
  ctx.fillStyle = body;
  ctx.fill(blob([[-20, 4], [-6, -7], [14, -6], [26, -1], [14, 7], [-6, 9], [-32, 10]]));
  ctx.fillStyle = '#ffae4a';
  ctx.fill(poly([[25, -3], [36, 1], [25, 3]]));
  ctx.restore();
}

/* ════════════ ÇATILAR ════════════ */
interface RoofPal {
  a: string;
  b: string;
  sh: string;
  hi: string;
  line: string;
}
export const ROOF: Record<Mode, RoofPal> = {
  dusk: { a: '#8f3f5e', b: '#b0555f', sh: '#4c2450', hi: '#ffb47c', line: '#34163c' },
  night: { a: '#38285e', b: '#463270', sh: '#1b1440', hi: '#8ba0ea', line: '#120d2e' },
  dead: { a: '#241a42', b: '#2e2150', sh: '#120d2c', hi: '#7a66c0', line: '#0a0720' },
};
/** Alaturka kiremit çatı: mahya + perspektifli sıralar. Tepe çizgisi y=0 */
export function tileRoof(ctx: Ctx, m: Mode, x: number, y: number, a = 1) {
  const c = layer(`roof-${m}`, W + 200, 420, (g) => {
    const p = ROOF[m];
    g.fillStyle = p.sh;
    g.fillRect(0, 40, W + 200, 400);
    const r = rng(9);
    const rows = 6;
    for (let q = rows; q >= 0; q--) {
      const y0 = 30 + q * 50 + q * q * 3.4;
      const tw = 58 + q * 7;
      const th = 62 + q * 7;
      const off = (q % 2) * tw * 0.5;
      for (let i = -1; i < (W + 260) / tw; i++) {
        const tx = i * tw + off - 20;
        const k = r();
        const t = new Path2D();
        t.moveTo(tx + 2, y0);
        t.lineTo(tx + 2, y0 + th * 0.62);
        t.bezierCurveTo(tx + 2, y0 + th, tx + tw - 2, y0 + th, tx + tw - 2, y0 + th * 0.62);
        t.lineTo(tx + tw - 2, y0);
        t.closePath();
        const gr = g.createLinearGradient(tx, 0, tx + tw, 0);
        gr.addColorStop(0, mixh(mixh(p.a, p.b, k), p.hi, m === 'dusk' ? 0.34 : 0.14));
        gr.addColorStop(0.3, mixh(p.a, p.b, k));
        gr.addColorStop(1, mixh(mixh(p.a, p.b, k), p.sh, 0.75));
        cel(g, t, gr, p.line, 2.6);
        g.strokeStyle = hexa(p.hi, m === 'dusk' ? 0.55 : 0.3);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(tx + 8, y0 + th * 0.66);
        g.quadraticCurveTo(tx + 14, y0 + th * 0.84, tx + tw * 0.44, y0 + th * 0.87);
        g.stroke();
      }
      // sıralar arası gölge
      const sg = g.createLinearGradient(0, y0 - 6, 0, y0 + 30);
      sg.addColorStop(0, hexa(p.sh, 0.7));
      sg.addColorStop(1, hexa(p.sh, 0));
      g.fillStyle = sg;
      g.fillRect(0, y0 - 6, W + 200, 36);
    }
    // mahya kiremitleri
    for (let i = 0; i < 26; i++) {
      const tx = i * 86 - 30;
      const t = new Path2D();
      t.moveTo(tx, 54);
      t.bezierCurveTo(tx, 6, tx + 14, 2, tx + 48, 2);
      t.bezierCurveTo(tx + 84, 2, tx + 98, 12, tx + 98, 54);
      t.closePath();
      const gr = g.createLinearGradient(0, 0, 0, 56);
      gr.addColorStop(0, mixh(p.b, p.hi, m === 'dusk' ? 0.5 : 0.22));
      gr.addColorStop(0.4, mixh(p.a, p.b, r()));
      gr.addColorStop(1, p.sh);
      cel(g, t, gr, p.line, 3);
      g.strokeStyle = hexa(p.hi, m === 'dusk' ? 0.9 : 0.5);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(tx + 12, 9);
      g.quadraticCurveTo(tx + 40, 3.5, tx + 82, 9);
      g.stroke();
    }
    const fg = g.createLinearGradient(0, 60, 0, 420);
    fg.addColorStop(0, hexa(p.line, 0));
    fg.addColorStop(1, hexa(p.line, 0.78));
    g.fillStyle = fg;
    g.fillRect(0, 60, W + 200, 380);
  });
  blit(ctx, c, x - 100, y, W + 200, 420, a);
}

export function chimney(ctx: Ctx, x: number, y: number, s: number, m: Mode) {
  const p = ROOF[m];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const b = poly([[-30, 0], [-28, -96], [28, -96], [30, 0]]);
  cel(ctx, b, mixh(p.b, p.sh, 0.3), p.line, 3);
  edge(ctx, b, -18, 0, hexa(p.sh, 0.75));
  for (let i = 0; i < 6; i++) ink(ctx, [[-29, -14 - i * 15], [29, -14 - i * 15]], 1.6, hexa(p.line, 0.5));
  cel(ctx, poly([[-38, -94], [38, -94], [34, -110], [-34, -110]]), p.b, p.line, 3);
  cel(ctx, poly([[-20, -110], [20, -110], [15, -134], [-15, -134]]), p.a, p.line, 3);
  ink(ctx, [[-29, -4], [-28, -94]], 4, hexa(p.hi, 0.75));
  ctx.restore();
}
export function antenna(ctx: Ctx, x: number, y: number, s: number, col: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ink(ctx, [[0, 0], [2, -170]], () => 4, col);
  ink(ctx, [[-52, -150], [56, -158]], () => 3, col);
  for (let i = 0; i < 6; i++) ink(ctx, [[-44 + i * 18, -166 - i * 1.4], [-44 + i * 18, -136 - i * 1.4]], () => 2.4, col);
  ink(ctx, [[-30, -110], [34, -114]], () => 3, col);
  ctx.restore();
}
export function dish(ctx: Ctx, x: number, y: number, s: number, m: Mode) {
  const p = ROOF[m];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ink(ctx, [[0, 0], [0, -34]], () => 6, p.line);
  ctx.rotate(-0.5);
  const d = ell(14, -52, 34, 40);
  cel(ctx, d, mixh(p.hi, p.b, 0.45), p.line, 3);
  edge(ctx, d, 9, -7, hexa(p.sh, 0.6));
  ink(ctx, [[14, -52], [48, -64]], () => 3, p.line);
  ctx.restore();
}
/** Rüzgârda çamaşır ipi */
export function laundry(ctx: Ctx, a: Pt, b: Pt, t: number, seed: number, dim = 0) {
  const sag = 26;
  const at = (u: number): Pt => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + sag * Math.sin(Math.PI * u)];
  ink(ctx, [at(0), at(0.25), at(0.5), at(0.75), at(1)], () => 2.6, mixh('#4a2850', '#0c0a26', dim));
  const cols = ['#fff0e2', '#e2505a', '#7fb0d8', '#f6bd52', '#fff0e2', '#a983d6'];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.7) / (n + 0.4);
    const q = at(u);
    const w = 38 + 16 * hash(seed + i);
    const h = 54 + 34 * hash(seed + i + 9);
    const sw = Math.sin(t * 2.6 + i * 0.9 + seed) * 12 + 10;
    const c = cols[(i + Math.floor(seed)) % cols.length];
    const p = blob([[q[0] - w / 2, q[1]], [q[0] + w / 2, q[1] + 2], [q[0] + w / 2 + sw * 0.5, q[1] + h * 0.5], [q[0] + w / 2 + sw, q[1] + h], [q[0] - w / 2 + sw, q[1] + h + 4], [q[0] - w / 2 + sw * 0.4, q[1] + h * 0.5]]);
    cel(ctx, p, mixh(c, '#1d1a4c', dim), mixh('#4a2850', '#0c0a26', dim), 2.4);
    edge(ctx, p, -12, -4, mixh('#7a4a80', '#0f0c30', dim, 0.35));
  }
}

/** Koşu sahnesi çatıları: 3840 birimlik döngülü şerit; koşu yüzeyi y=0 */
export const STRIP = 3840;
export const GAPS: [number, number][] = [
  [900, 1090],
  [2130, 2330],
  [3240, 3420],
];
export function roofStrip(ctx: Ctx, scroll: number, y: number, m: Mode = 'dead') {
  const c = layer(
    `strip-${m}`,
    STRIP,
    420,
    (g) => {
      const p = ROOF[m];
      const cp = NEAR[m];
      g.translate(0, 130);
      const r = rng(31);
      const edges = [0, ...GAPS.flat(), STRIP];
      for (let i = 0; i < edges.length; i += 2) {
        const x0 = edges[i];
        const x1 = edges[i + 1];
        const wg = g.createLinearGradient(0, 0, 0, 290);
        wg.addColorStop(0, cp.wall[1]);
        wg.addColorStop(1, cp.shade);
        g.fillStyle = wg;
        g.fillRect(x0 + (i ? 14 : 0), 26, x1 - x0 - (i ? 14 : 0) - (x1 < STRIP ? 14 : 0), 300);
        for (let q = x0 + 60; q < x1 - 70; q += 92) {
          const w = poly([[q, 92], [q + 44, 92], [q + 44, 158], [q, 158]]);
          cel(g, w, cp.win, p.line, 3);
          g.fillStyle = hexa(p.hi, 0.16);
          g.fillRect(q, 92, 9, 66);
          g.fillStyle = mixh(cp.wall[1], p.hi, 0.12);
          g.fillRect(q - 6, 160, 56, 8);
          cel(g, poly([[q, 212], [q + 44, 212], [q + 44, 290], [q, 290]]), cp.win, p.line, 3);
        }
        // saçak kiremitleri
        for (let q = x0; q < x1; q += 44) {
          const t = new Path2D();
          t.moveTo(q, 0);
          t.lineTo(q, 24);
          t.bezierCurveTo(q, 48, q + 44, 48, q + 44, 24);
          t.lineTo(q + 44, 0);
          t.closePath();
          cel(g, t, mixh(p.a, p.b, r()), p.line, 2.6);
        }
        cel(g, poly([[x0 - 4, -8], [x1 + 4, -8], [x1 + 4, 9], [x0 - 4, 9]]), p.b, p.line, 2.6);
        g.fillStyle = hexa(p.hi, 0.6);
        g.fillRect(x0 - 2, -7, x1 - x0 + 4, 3.4);
      }
      for (const [cx, k] of [[330, 0], [610, 1], [1380, 0], [1700, 2], [2540, 1], [2860, 0], [3560, 2]] as Pt[]) {
        if (k === 0) chimney(g, cx, -8, 0.82, m);
        else if (k === 1) antenna(g, cx, -8, 0.72, p.line);
        else dish(g, cx, -8, 0.9, m);
      }
    },
    0.8,
  );
  const off = ((scroll % STRIP) + STRIP) % STRIP;
  for (let x = -off; x < W + 200; x += STRIP) blit(ctx, c, x, y - 130, STRIP, 420);
}

/** Uzak çatı şeridi (paralaks) */
export function midStrip(ctx: Ctx, scroll: number, y: number, m: Mode = 'dead', lights = 0) {
  const w = 2600;
  const c = layer(`mid-${m}-${lights > 0 ? 1 : 0}`, w, 460, (g) => {
    const top = (x: number) => 110 + 34 * Math.sin((x / w) * TAU * 2) + 20 * Math.sin((x / w) * TAU * 5);
    for (const L of lights > 0 ? [false, true] : [false])
      houses(g, { seed: 47, x0: -10, x1: w, rows: 4, top, bottom: 400, size: 74, pal: NEAR[m], lights: L, litP: 0.3 });
  }, 0.8);
  const off = ((scroll % w) + w) % w;
  ctx.fillStyle = NEAR[m].shade;
  ctx.fillRect(-300, y + 420, W + 600, H);
  for (let x = -off; x < W + 200; x += w) blit(ctx, c, x, y, w, 460);
}

/** Bokeh ışıklar */
export function bokeh(ctx: Ctx, t: number, seed: number, n: number, y0: number, y1: number, a: number, dx = 0) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = ((hash(seed + i) * (W + 300) + dx) % (W + 300)) - 150;
    const y = lerp(y0, y1, hash(seed + i + 40));
    const r = 14 + 44 * hash(seed + i + 80);
    const c = rgb(LIT[i % LIT.length]);
    const f = a * (0.3 + 0.5 * hash(seed + i + 5)) * (0.8 + 0.2 * noise(t * 1.4 + i, 3));
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, css(c, f * 0.6));
    g.addColorStop(0.84, css(c, f * 0.8));
    g.addColorStop(0.94, css(c, f));
    g.addColorStop(1, css(c, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Kırık saksı (Zerre'nin düştüğü yer) */
export function flowerPot(ctx: Ctx, x: number, y: number, s: number, m: Mode, broken = 0, t = 0) {
  const p = ROOF[m];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (!broken) {
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3 + Math.sin(t * 2 + i) * 0.04;
      const tip: Pt = [Math.sin(a) * 74, -96 - Math.cos(a) * 62];
      ink(ctx, [[0, -84], [tip[0] * 0.4, tip[1] * 0.7 - 26], tip], () => 4, mixh('#3f6b4a', p.sh, m === 'dusk' ? 0.25 : 0.55));
      ctx.fillStyle = mixh('#ff5a6e', p.sh, m === 'dusk' ? 0.05 : 0.4);
      for (let k = 0; k < 5; k++) ctx.fill(ell(tip[0] + Math.cos(k * 1.26) * 9, tip[1] + Math.sin(k * 1.26) * 9, 8, 8));
      ctx.fillStyle = '#ffe08a';
      ctx.fill(ell(tip[0], tip[1], 4.4, 4.4));
    }
    const b = poly([[-44, -84], [44, -84], [32, 0], [-32, 0]]);
    cel(ctx, b, mixh('#d0693f', p.a, 0.35), p.line, 3.4);
    edge(ctx, b, -22, 0, hexa(p.sh, 0.6));
    cel(ctx, poly([[-51, -98], [51, -98], [49, -78], [-49, -78]]), mixh('#e07b4a', p.b, 0.3), p.line, 3.4);
  } else {
    const c = mixh('#d0693f', p.a, 0.4);
    // toprak
    cel(ctx, blob([[-130, 0], [-96, -20], [-40, -30], [30, -32], [96, -20], [134, 0], [70, 12], [-66, 12]]), mixh('#5a3a44', p.sh, 0.45), p.line, 3);
    for (const q of [
      [[-120, -4], [-94, -58], [-58, -44], [-66, 2]],
      [[74, 2], [66, -52], [104, -66], [132, -10]],
      [[-34, 12], [-14, -16], [22, -10], [12, 16]],
      [[150, 8], [164, -16], [190, -4], [176, 12]],
    ] as Pt[][]) {
      const s1 = poly(q);
      cel(ctx, s1, c, p.line, 3.4);
      edge(ctx, s1, -6, 6, hexa(p.hi, 0.5));
    }
    ink(ctx, [[-150, 4], [-176, -20], [-206, -22]], () => 4, mixh('#3f6b4a', p.sh, 0.5));
    ctx.fillStyle = mixh('#ff5a6e', p.sh, 0.4);
    for (let k = 0; k < 5; k++) ctx.fill(ell(-210 + Math.cos(k * 1.26) * 10, -24 + Math.sin(k * 1.26) * 10, 9, 9));
  }
  ctx.restore();
}

/** Teras korkuluğu (gece yakın plan zeminleri) */
export function terrace(ctx: Ctx, m: Mode, y = 780) {
  const c = layer(`terrace-${m}`, W, H - 700 + 100, (g) => {
    const p = ROOF[m];
    const gy = 90;
    g.fillStyle = vgrad(g, gy, 480, [
      [0, mixh(p.b, p.sh, 0.35)],
      [1, p.sh],
    ]);
    g.fillRect(0, gy, W, 500);
    // döşeme
    g.strokeStyle = hexa(p.line, 0.6);
    g.lineWidth = 3;
    for (let i = -14; i <= 14; i++) {
      g.beginPath();
      g.moveTo(W / 2 + i * 110, gy + 8);
      g.lineTo(W / 2 + i * 310, 520);
      g.stroke();
    }
    for (const q of [0.06, 0.18, 0.36, 0.62]) {
      g.beginPath();
      g.moveTo(0, gy + 8 + q * 400);
      g.lineTo(W, gy + 8 + q * 400);
      g.stroke();
    }
    // korkuluk duvarı
    cel(g, poly([[-10, 20], [W + 10, 20], [W + 10, gy + 8], [-10, gy + 8]]), mixh(p.a, p.sh, 0.3), p.line, 3.4);
    for (let i = 0; i < 40; i++) {
      const t = new Path2D();
      const tx = i * 52 - 20;
      t.moveTo(tx, 30);
      t.bezierCurveTo(tx, 0, tx + 52, 0, tx + 52, 30);
      t.closePath();
      cel(g, t, mixh(p.a, p.b, hash(i)), p.line, 3);
      g.strokeStyle = hexa(p.hi, 0.5);
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(tx + 10, 14);
      g.quadraticCurveTo(tx + 26, 7, tx + 42, 14);
      g.stroke();
    }
  });
  blit(ctx, c, 0, y - 90, W, 480);
}
export { limb };
