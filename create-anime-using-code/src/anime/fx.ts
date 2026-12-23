/** Efektler: hız çizgileri, patlama, şok halkası, kalkan, başlık yazısı, altyazı ve film dokusu. */
import {
  type Ctx,
  type Pt,
  type RGB,
  H,
  TAU,
  W,
  clamp,
  css,
  ell,
  glint,
  glow,
  hash,
  hexa,
  ink,
  layer,
  lerp,
  makeCanvas,
  noise,
  outBack,
  outCubic,
  poly,
  rng,
  seg,
  star,
} from './core';
import { GLYPH } from './glyphs';
import type { Cue, Who } from './script';

/** Kamera: (x,y) kadrajın merkezine gelen dünya noktası */
export function cam(ctx: Ctx, x: number, y: number, z = 1, r = 0) {
  ctx.translate(W / 2, H / 2);
  if (r) ctx.rotate(r);
  ctx.scale(z, z);
  ctx.translate(-x, -y);
}
export const shake = (t: number, amp: number): Pt => [noise(t * 22, 1) * amp, noise(t * 22, 2) * amp];

/** Odak çizgileri */
export function focusLines(ctx: Ctx, t: number, o: { x?: number; y?: number; n?: number; inner?: number; color?: string; a?: number; w?: number }) {
  const x = o.x ?? W / 2;
  const y = o.y ?? H / 2;
  const n = o.n ?? 90;
  const inner = o.inner ?? 420;
  const f = Math.floor(t * 12);
  ctx.save();
  ctx.globalAlpha *= o.a ?? 1;
  ctx.fillStyle = o.color ?? '#fff';
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = ((i + hash(i + f * 7.3)) / n) * TAU;
    const r0 = inner * (0.86 + 0.75 * hash(i * 3.1 + f));
    const w = (o.w ?? 0.012) * (0.3 + hash(i + f * 2.7));
    const R = 1500;
    ctx.moveTo(x + Math.cos(a) * r0 * 1.25, y + Math.sin(a) * r0 * 0.8);
    ctx.lineTo(x + Math.cos(a - w) * R, y + Math.sin(a - w) * R);
    ctx.lineTo(x + Math.cos(a + w) * R, y + Math.sin(a + w) * R);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}
/** Yatay hız çizgileri */
export function dashLines(ctx: Ctx, t: number, o: { n?: number; color?: RGB; a?: number; speed?: number; y0?: number; y1?: number }) {
  const n = o.n ?? 34;
  const c = o.color ?? [220, 214, 255];
  for (let i = 0; i < n; i++) {
    const sp = (o.speed ?? 3600) * (0.6 + 0.8 * hash(i + 2));
    const l = 180 + 620 * hash(i + 5);
    const x = W + 200 - ((t * sp + hash(i) * 4000) % (W + 1400));
    const y = lerp(o.y0 ?? 0, o.y1 ?? H, hash(i + 9 + Math.floor((t * sp + hash(i) * 4000) / (W + 1400))));
    ink(ctx, [[x, y], [x + l * 0.5, y], [x + l, y]], (u) => 1 + 4 * (1 - u) * hash(i + 3), css(c, (o.a ?? 0.35) * (0.4 + 0.6 * hash(i + 4))), 2);
  }
}
/** Dönen ışık huzmeleri */
export function rays(ctx: Ctx, x: number, y: number, R: number, t: number, c: RGB, a: number, n = 14) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, css(c, a));
  g.addColorStop(0.35, css(c, a * 0.45));
  g.addColorStop(1, css(c, 0));
  ctx.fillStyle = g;
  for (const d of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU + t * 0.16 * d + hash(i + (d > 0 ? 0 : 30)) * 0.4;
      const w = 0.035 + 0.09 * hash(i + 4);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(an - w) * R, Math.sin(an - w) * R);
      ctx.lineTo(Math.cos(an + w) * R, Math.sin(an + w) * R);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.restore();
}
export function ring(ctx: Ctx, x: number, y: number, r: number, w: number, c: RGB, a: number, sq = 1) {
  if (a <= 0 || r <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = css(c, a);
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * sq, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = css(c, a * 0.3);
  ctx.lineWidth = w * 4;
  ctx.stroke();
  ctx.restore();
}
/** Havada süzülen ışık tozu */
export function motes(ctx: Ctx, t: number, o: { seed: number; n: number; c?: RGB; a?: number; up?: number; sx?: number; size?: number; y0?: number; y1?: number; x0?: number; x1?: number }) {
  const c = o.c ?? [255, 230, 160];
  const y0 = o.y0 ?? -40;
  const y1 = o.y1 ?? H + 40;
  const x0 = o.x0 ?? -40;
  const x1 = o.x1 ?? W + 40;
  const hh = y1 - y0;
  const ww = x1 - x0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < o.n; i++) {
    const k = hash(o.seed + i);
    const v = (o.up ?? 40) * (0.5 + hash(o.seed + i + 200));
    const y = y0 + ((((hash(o.seed + i + 50) * hh - t * v) % hh) + hh) % hh);
    const x = x0 + ((((k * ww + t * (o.sx ?? 6) + Math.sin(t * 0.8 + i) * 22) % ww) + ww) % ww);
    const f = 0.5 + 0.5 * Math.sin(t * (2 + k * 3) + i);
    const s = (o.size ?? 5) * (0.5 + hash(o.seed + i + 90));
    const a = (o.a ?? 0.8) * f;
    if (i % 4 === 0) glint(ctx, x, y, s * 3.2, css(c, a), 0.12);
    else {
      ctx.fillStyle = css(c, a);
      ctx.beginPath();
      ctx.arc(x, y, s * 0.42, 0, TAU);
      ctx.fill();
    }
    glow(ctx, x, y, s * 4, c, a * 0.22);
  }
  ctx.restore();
}
/** Dışa saçılan parçacık patlaması; k: 0→1 */
export function scatter(ctx: Ctx, x: number, y: number, k: number, o: { n: number; R: number; c: RGB[]; seed?: number; size?: number; g?: number; flat?: number }) {
  if (k <= 0 || k >= 1) return;
  const e = outCubic(k);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < o.n; i++) {
    const s = (o.seed ?? 1) + i;
    const a = hash(s) * TAU;
    const d = o.R * e * (0.25 + 0.75 * hash(s + 40));
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d * (o.flat ?? 1) + (o.g ?? 0) * k * k;
    const r = (o.size ?? 9) * (0.4 + hash(s + 80)) * (1 - k * 0.6);
    const c = o.c[i % o.c.length];
    glint(ctx, px, py, r * 2.2, css(c, (1 - k) ** 0.7), 0.2, k * 3 + i);
  }
  ctx.restore();
}
/** Kuyruklu yıldız izi */
export function comet(ctx: Ctx, pts: Pt[], w: number, a = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ink(ctx, pts, (u) => w * 3.2 * u ** 1.8, css([120, 130, 255], 0.16 * a), 5);
  ink(ctx, pts, (u) => w * 1.6 * u ** 1.6, css([255, 200, 120], 0.34 * a), 5);
  ink(ctx, pts, (u) => w * 0.7 * u ** 1.5, css([255, 246, 214], 0.95 * a), 5);
  const e = pts[pts.length - 1];
  glow(ctx, e[0], e[1], w * 11, [255, 220, 150], 0.7 * a);
  glint(ctx, e[0], e[1], w * 9, css([255, 250, 230], 0.9 * a), 0.08);
  ctx.restore();
}
/** Çizgi roman darbe karesi: iki kare zıt renk */
export function impact(ctx: Ctx, k: number, x: number, y: number) {
  const f = Math.floor(k * 24);
  if (f < 0 || f > 2) return;
  ctx.save();
  ctx.fillStyle = f === 1 ? '#0a0618' : '#fff';
  ctx.fillRect(-60, -60, W + 120, H + 120);
  ctx.restore();
  focusLines(ctx, k * 3 + f, { x, y, n: 70, inner: 190, color: f === 1 ? '#fff' : '#0a0618', w: 0.03 });
  ctx.fillStyle = f === 1 ? '#fff' : '#0a0618';
  ctx.fill(star(x, y, 230, 96, 9, f));
}

/** Şimşek: titreme yok, sönen iki parıltı */
export const bolt = (q: number) => (q < 0 ? 0 : Math.max(0, 1 - q / 0.3) * 0.9 + (q > 0.34 ? Math.max(0, 1 - (q - 0.34) / 0.4) * 0.42 : 0));

/** Selçuklu yıldızından büyü kalkanı */
export function shield(ctx: Ctx, x: number, y: number, R: number, t: number, a: number, c: RGB = [255, 222, 140], hit = 0) {
  if (a <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
  g.addColorStop(0, css(c, 0.1 * a + 0.3 * hit));
  g.addColorStop(0.85, css(c, 0.34 * a + 0.3 * hit));
  g.addColorStop(1, css(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fill();
  ctx.lineJoin = 'round';
  const line = (w: number, al: number) => {
    ctx.strokeStyle = css(c, al * a);
    ctx.lineWidth = w;
    ctx.stroke();
  };
  const oct = (r: number, rot: number) => {
    // sekiz köşeli yıldız: üst üste iki kare
    for (const k of [0, Math.PI / 4]) {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const q = rot + k + (i * TAU) / 4;
        const px = Math.cos(q) * r;
        const py = Math.sin(q) * r;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      line(13, 0.28);
      line(4, 1);
    }
  };
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.96, 0, TAU);
  line(14, 0.2);
  line(4, 1);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.88, 0, TAU);
  line(2, 0.8);
  oct(R * 0.88, t * 0.5);
  oct(R * 0.6, -t * 0.8);
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.43, 0, TAU);
  line(3, 0.8);
  oct(R * 0.32, t * 1.3);
  for (let i = 0; i < 16; i++) {
    const q = -t * 0.35 + (i * TAU) / 16;
    glint(ctx, Math.cos(q) * R * 0.92, Math.sin(q) * R * 0.92, 15, css(c, a), 0.24, q);
  }
  ctx.restore();
}

/* ════════════ BAŞLIK ════════════ */
const pathCache = new Map<string, Path2D>();
const glyphPath = (ch: string) => {
  let p = pathCache.get(ch);
  if (!p) {
    p = new Path2D(GLYPH[ch].d);
    pathCache.set(ch, p);
  }
  return p;
};
export function letters(text: string, track = 0) {
  const out: { ch: string; x: number; w: number }[] = [];
  let x = 0;
  for (const ch of text) {
    if (ch === ' ') {
      x += 300;
      continue;
    }
    const w = GLYPH[ch].w;
    out.push({ ch, x, w });
    x += w + track;
  }
  return { list: out, width: x - track };
}
/** Harfleri tek tek belirerek yazar. k(i): harfin görünürlüğü */
export function lettering(ctx: Ctx, text: string, cx: number, y: number, size: number, k: (i: number) => number, o: { track?: number; fill?: string; glowA?: number; sheen?: number } = {}) {
  const { list, width } = letters(text, o.track ?? 30);
  const s = size / 1000;
  const x0 = cx - (width * s) / 2;
  const centers: Pt[] = [];
  list.forEach((l, i) => {
    const v = clamp(k(i));
    centers.push([x0 + (l.x + l.w / 2) * s, y - size * 0.36]);
    if (v <= 0) return;
    ctx.save();
    ctx.globalAlpha *= v;
    const z = lerp(1.18, 1, outCubic(v));
    const mx = x0 + (l.x + l.w / 2) * s;
    ctx.translate(mx, y - size * 0.36 + (1 - outCubic(v)) * 26);
    ctx.scale(s * z, s * z);
    ctx.translate(-l.w / 2, 360);
    const p = glyphPath(l.ch);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(28,18,74,.55)';
    ctx.lineWidth = 46;
    ctx.stroke(p);
    ctx.strokeStyle = `rgba(255,214,140,${0.22 * (o.glowA ?? 1)})`;
    ctx.lineWidth = 26;
    ctx.stroke(p);
    const g = ctx.createLinearGradient(0, -760, 0, 40);
    g.addColorStop(0, '#fffdf4');
    g.addColorStop(0.55, '#ffeec2');
    g.addColorStop(1, '#ffc98a');
    ctx.fillStyle = o.fill ?? g;
    ctx.fill(p);
    if (o.sheen !== undefined) {
      ctx.save();
      ctx.clip(p);
      const sx = lerp(-400, width + 400, o.sheen) - l.x;
      const q = ctx.createLinearGradient(sx - 220, 0, sx + 220, 120);
      q.addColorStop(0, 'rgba(255,255,255,0)');
      q.addColorStop(0.5, 'rgba(255,255,255,.95)');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = q;
      ctx.fillRect(-200, -900, 1400, 1100);
      ctx.restore();
    }
    ctx.restore();
  });
  return centers;
}
/** Dikey Japonca alt başlık: 最後の星 */
export function kana(ctx: Ctx, x: number, y: number, size: number, a: number, col = '#ffe9c0') {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.fillStyle = col;
  [...'最後の星'].forEach((ch, i) => {
    ctx.save();
    ctx.translate(x - size / 2, y + i * size * 1.24 + size * 0.86);
    ctx.scale(size / 1000, size / 1000);
    ctx.fill(glyphPath(ch));
    ctx.restore();
  });
  ctx.restore();
}

/* ════════════ YAZI ════════════ */
export const FONT = "'M PLUS Rounded 1c','Nunito','Segoe UI',system-ui,sans-serif";
const SUBCOL: Record<Who, string> = {
  anlatici: '#ffffff',
  ela: '#fff6e0',
  simit: '#ffcf96',
  zerre: '#ffe98f',
  karalti: '#d9c2ff',
  minik: '#d9c2ff',
};
export function text(ctx: Ctx, s: string, x: number, y: number, size: number, o: { w?: number; c?: string; a?: number; align?: CanvasTextAlign; stroke?: string; sw?: number; italic?: boolean } = {}) {
  ctx.save();
  ctx.globalAlpha *= o.a ?? 1;
  ctx.font = `${o.italic ? 'italic ' : ''}${o.w ?? 800} ${size}px ${FONT}`;
  ctx.textAlign = o.align ?? 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  if (o.stroke) {
    ctx.strokeStyle = o.stroke;
    ctx.lineWidth = o.sw ?? size * 0.22;
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = o.c ?? '#fff';
  ctx.fillText(s, x, y);
  ctx.restore();
}
export function subtitle(ctx: Ctx, c: Cue, t: number, big = 1) {
  const a = Math.min(seg(t, c.a, c.a + 0.12), 1 - seg(t, c.b - 0.12, c.b));
  if (a <= 0) return;
  const size = 50 * big;
  ctx.save();
  ctx.font = `800 ${size}px ${FONT}`;
  // iki satıra böl
  const max = 1500;
  let lines = [c.text];
  if (ctx.measureText(c.text).width > max) {
    // dengeli bölme: noktalama sonrasını yeğle
    const words = c.text.split(' ');
    let best = Infinity;
    for (let i = 1; i < words.length; i++) {
      const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const cost = Math.abs(ctx.measureText(l[0]).width - ctx.measureText(l[1]).width) - (/[,:.]$/.test(l[0]) ? 420 : 0);
      if (cost < best) {
        best = cost;
        lines = l;
      }
    }
  }
  ctx.restore();
  lines.forEach((l, i) =>
    text(ctx, l, W / 2, H - 78 - (lines.length - 1 - i) * size * 1.3, size, {
      a,
      c: SUBCOL[c.who],
      stroke: 'rgba(16,10,40,.86)',
      sw: size * 0.24,
    }),
  );
}

/* ════════════ FİLM DOKUSU ════════════ */
export function letterbox(ctx: Ctx, k: number) {
  if (k <= 0) return;
  ctx.fillStyle = '#05040f';
  const h = 118 * k;
  ctx.fillRect(-10, -10, W + 20, h + 10);
  ctx.fillRect(-10, H - h, W + 20, h + 10);
}
let grainTile: HTMLCanvasElement | null = null;
function grain() {
  if (grainTile) return grainTile;
  const c = makeCanvas(220, 220);
  const g = c.getContext('2d')!;
  const im = g.createImageData(220, 220);
  const r = rng(99);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = r() > 0.5 ? 255 : 0;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
    im.data[i + 3] = r() * 22;
  }
  g.putImageData(im, 0, 0);
  grainTile = c;
  return c;
}
let b1: HTMLCanvasElement | null = null;
let b2: HTMLCanvasElement | null = null;
/** Parlama, kenar karartma ve gren. px: gerçek tuval boyutu */
export function post(ctx: Ctx, src: HTMLCanvasElement, t: number, o: { bloom: number; vig: number; grain: number }) {
  if (o.bloom > 0) {
    const w = Math.max(32, Math.round(src.width / 5));
    const h = Math.max(18, Math.round(src.height / 5));
    if (!b1 || b1.width !== w) {
      b1 = makeCanvas(w, h);
      b2 = makeCanvas(w / 3, h / 3);
    }
    const g1 = b1.getContext('2d')!;
    const g2 = b2!.getContext('2d')!;
    g1.globalCompositeOperation = 'copy';
    g1.drawImage(src, 0, 0, w, h);
    g1.globalCompositeOperation = 'multiply';
    g1.drawImage(b1, 0, 0);
    g1.drawImage(b1, 0, 0);
    g2.globalCompositeOperation = 'copy';
    g2.imageSmoothingQuality = 'high';
    g2.drawImage(b1, 0, 0, b2!.width, b2!.height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = o.bloom * 0.5;
    ctx.drawImage(b1, 0, 0, W, H);
    ctx.globalAlpha = o.bloom * 0.6;
    ctx.drawImage(b2!, 0, 0, W, H);
    ctx.restore();
  }
  if (o.vig > 0) {
    const v = layer('vignette', W, H, (g) => {
      const q = g.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1180);
      q.addColorStop(0, 'rgba(8,4,30,0)');
      q.addColorStop(1, 'rgba(8,4,30,.62)');
      g.fillStyle = q;
      g.fillRect(0, 0, W, H);
    }, 0.25);
    ctx.save();
    ctx.globalAlpha = o.vig;
    ctx.drawImage(v, 0, 0, W, H);
    ctx.restore();
  }
  if (o.grain > 0) {
    const f = Math.floor(t * 12);
    ctx.save();
    ctx.globalAlpha = o.grain;
    const p = ctx.createPattern(grain(), 'repeat');
    if (p) {
      const ox = Math.floor(hash(f) * 220);
      const oy = Math.floor(hash(f + 5) * 220);
      ctx.translate(-ox, -oy);
      ctx.fillStyle = p;
      ctx.fillRect(0, 0, W + 220, H + 220);
    }
    ctx.restore();
  }
}
export { ell, hexa, outBack, poly };
