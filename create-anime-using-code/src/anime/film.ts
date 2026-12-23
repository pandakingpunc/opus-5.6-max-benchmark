/** Kurgu masası: planlar, geçişler, altyazı ve kare çizici. */
import { type Ctx, H, W, clamp, makeCanvas, seg, setLayerScale } from './core';
import { letterbox, post, subtitle } from './fx';
import {
  type Draw,
  duskWide,
  elaSmile,
  elaWonder,
  eyesRun,
  eyesWide,
  fallingStar,
  karaltiRises,
  potCrash,
  prologue,
  rooftop,
  rooftopDusk,
  starDies,
  starsGoOut,
  thePlan,
  titleCard,
  zerreTells,
} from './scenes1';
import {
  chaseA,
  chaseB,
  chaseFront,
  clash,
  confession,
  credits,
  darkHeart,
  epilogue,
  farewell,
  fading,
  finale,
  leap,
  lightPath,
  lanternLit,
  resolve,
  scarfGift,
  standoff,
  shieldFight,
  starsReturn,
  starsFreed,
  towerDread,
  understanding,
} from './scenes2';
import { BAR, CUES, DURATION } from './script';

type Fade = ['black' | 'white' | 'mix', number];
interface Shot {
  id: string;
  a: number;
  b: number;
  draw: Draw;
  in?: Fade;
  out?: Fade;
  box?: number;
  bloom?: number;
  vig?: number;
}
const S = (id: string, from: number, to: number, draw: Draw, o: Partial<Shot> = {}): Shot => ({ id, a: from * BAR, b: to * BAR, draw, ...o });

export const SHOTS: Shot[] = [
  S('masal', 0, 4, prologue, { vig: 0.8 }),
  S('baslik', 4, 6, titleCard, { in: ['mix', 0.9], vig: 0.7 }),
  S('gunbatimi', 6, 9, duskWide, { in: ['mix', 1.3], bloom: 0.26, vig: 0.5 }),
  S('cati', 9, 12, rooftop, { in: ['mix', 0.7], bloom: 0.24, vig: 0.55 }),
  S('gulumse', 12, 14, elaSmile, { bloom: 0.2, vig: 0.6 }),
  S('sonen', 14, 15, starDies, { bloom: 0.3, vig: 0.8 }),
  S('gozler', 15, 16, eyesWide, { box: 1, bloom: 0.16 }),
  S('yildizlar', 16, 18, starsGoOut, { vig: 0.9 }),
  S('dusus', 18, 20, fallingStar, { bloom: 0.4, vig: 0.8 }),
  S('saksi', 20, 22, potCrash, { in: ['white', 0.7], vig: 0.9 }),
  S('merak', 22, 23.5, elaWonder, { bloom: 0.24, vig: 0.8 }),
  S('zerre', 23.5, 25.5, zerreTells, { bloom: 0.22, vig: 0.8 }),
  S('plan', 25.5, 28, thePlan, { bloom: 0.24, vig: 0.8 }),
  S('karalti', 28, 31, karaltiRises, { vig: 1 }),
  S('kos', 31, 32, eyesRun, { box: 1, vig: 0.8 }),
  S('kosu', 32, 35, chaseA, { box: 0.6, vig: 0.9 }),
  S('kosu-on', 35, 36.5, chaseFront, { box: 0.6, vig: 0.8 }),
  S('kosu-son', 36.5, 38, chaseB, { box: 0.6, vig: 0.9 }),
  S('atlayis', 38, 40, leap, { box: 1, bloom: 0.1, vig: 0.7 }),
  S('isik-yolu', 40, 42, lightPath, { in: ['white', 0.8], bloom: 0.2, vig: 0.8 }),
  S('kule', 42, 44, towerDread, { vig: 1 }),
  S('yuzlesme', 44, 46, standoff, { vig: 0.9 }),
  S('kalkan', 46, 48, shieldFight, { bloom: 0.36, vig: 0.7 }),
  S('sonuk', 48, 49.5, fading, { vig: 1 }),
  S('karar', 49.5, 51, resolve, { bloom: 0.34, vig: 0.7 }),
  S('parla', 51, 53, clash, { bloom: 0.4, vig: 0.5, out: ['white', 1.7] }),
  S('ic', 53, 56, darkHeart, { in: ['white', 2.2], bloom: 0.05, vig: 0.4 }),
  S('anlayis', 56, 58, understanding, { bloom: 0.05, vig: 0.4 }),
  S('atki', 58, 60.5, scarfGift, { bloom: 0.05, vig: 0.4 }),
  S('itiraf', 60.5, 63, confession, { bloom: 0.05, vig: 0.4 }),
  S('serbest', 63, 65, starsFreed, { bloom: 0.08, vig: 0.4, out: ['white', 0.9] }),
  S('fener', 65, 68, lanternLit, { in: ['white', 0.7], bloom: 0.24, vig: 0.7 }),
  S('veda', 68, 70, farewell, { bloom: 0.3, vig: 0.7 }),
  S('donus', 70, 72, starsReturn, { bloom: 0.34, vig: 0.7 }),
  S('ev', 72, 76, epilogue, { in: ['mix', 1.4], bloom: 0.28, vig: 0.7 }),
  S('son', 76, 78, finale, { in: ['mix', 0.9], bloom: 0.3, vig: 0.7 }),
  S('jenerik', 78, 81, credits, { in: ['mix', 0.9], vig: 0.7, out: ['black', 1.8] }),
];

export const shotAt = (T: number) => {
  for (let i = SHOTS.length - 1; i >= 0; i--) if (T >= SHOTS[i].a) return i;
  return 0;
};

let scratch: HTMLCanvasElement | null = null;

export interface RenderOpt {
  subs?: boolean;
  /** küçük önizleme: katman önbelleğinin ölçeğini değiştirmez, film dokusunu atlar */
  thumb?: boolean;
  subScale?: number;
}
/** Bekleme ekranı: filmin ana karesi, ekranı doldurur */
export function renderPoster(canvas: HTMLCanvasElement, ctx: Ctx, t: number) {
  const s = Math.max(canvas.width / W, canvas.height / H);
  setLayerScale(Math.min(s, 1.25));
  const vw = canvas.width / s;
  const vh = canvas.height / s;
  // dar ekranda kadraj Ela ile Simit'e kayar
  const fx = clamp(1185, vw / 2, W - vw / 2);
  const fy = clamp(H - vh / 2, vh / 2, H - vh / 2);
  ctx.setTransform(s, 0, 0, s, canvas.width / 2 - fx * s, canvas.height / 2 - fy * s);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  rooftopDusk(ctx, t, { even: 0.3, starA: 0, tilt: -0.05, props: false });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Önbelleği ısıtmak için filmin her planından birkaç an */
export const WARM: number[] = SHOTS.flatMap((s) => [s.a + 0.1, s.a + (s.b - s.a) * 0.55, s.a + (s.b - s.a) * 0.9]);

/** Filmin T saniyesindeki kareyi çizer. Aynı T her zaman aynı kareyi verir. */
export function renderFrame(canvas: HTMLCanvasElement, ctx: Ctx, T: number, o: RenderOpt = {}) {
  const s = canvas.width / W;
  if (!o.thumb) setLayerScale(s);
  const time = clamp(T, 0, DURATION - 0.001);
  const i = shotAt(time);
  const sh = SHOTS[i];
  const t = time - sh.a;
  const d = sh.b - sh.a;

  const paint = (c: Ctx, q: Shot, tt: number) => {
    c.save();
    c.setTransform(s, 0, 0, s, 0, 0);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    q.draw(c, tt, q.b - q.a, q.a + tt);
    c.restore();
  };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#05040f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (sh.in?.[0] === 'mix' && t < sh.in[1] && i > 0) {
    const pv = SHOTS[i - 1];
    paint(ctx, pv, pv.b - pv.a + t);
    if (!scratch || scratch.width !== canvas.width || scratch.height !== canvas.height) scratch = makeCanvas(canvas.width, canvas.height);
    const x = scratch.getContext('2d')!;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, scratch.width, scratch.height);
    paint(x, sh, t);
    ctx.globalAlpha = seg(t, 0, sh.in[1]);
    ctx.drawImage(scratch, 0, 0);
    ctx.globalAlpha = 1;
  } else paint(ctx, sh, t);

  ctx.setTransform(s, 0, 0, s, 0, 0);
  if (sh.in && sh.in[0] !== 'mix' && t < sh.in[1]) {
    ctx.globalAlpha = 1 - seg(t, 0, sh.in[1]);
    ctx.fillStyle = sh.in[0] === 'white' ? '#fffdf6' : '#000';
    ctx.fillRect(0, 0, W, H);
  }
  if (sh.out && t > d - sh.out[1]) {
    ctx.globalAlpha = seg(t, d - sh.out[1], d - 0.04);
    ctx.fillStyle = sh.out[0] === 'white' ? '#fffdf6' : '#000';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.globalAlpha = 1;
  if (!o.thumb) post(ctx, canvas, time, { bloom: sh.bloom ?? 0.3, vig: sh.vig ?? 0.7, grain: 0.3 });
  if (sh.box) letterbox(ctx, sh.box * seg(t, -0.01, i > 0 && SHOTS[i - 1].box ? 0 : 0.25));

  if (o.subs !== false)
    for (const c of CUES)
      if (time >= c.a && time < c.b) subtitle(ctx, c, time, o.subScale ?? 1);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}
