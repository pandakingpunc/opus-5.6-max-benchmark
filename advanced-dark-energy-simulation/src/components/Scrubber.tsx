import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { engine, type FrameInfo } from "../app/engine";
import { age, num } from "../app/format";
import { chaptersOf, endingOf } from "../app/story";
import { T_LAST, T_LIN1, T_START, tOfX, xOfT } from "../app/timeline";
import { Cosmology, densitiesOf, type CosmoState } from "../physics/cosmology";
import { PALETTE } from "./palette";
import { useEngine, useFrame } from "./useEngine";

const AXIS = 26;
/** Dikey eksenin tepesindeki ölçek çarpanı */
const A_TOP = 3.25;
const STEP = 4;

interface Column {
  x: number;
  a: number;
  r: number;
  m: number;
  de: number;
}

function polyline(c: Cosmology, w: number, y: (a: number) => number) {
  const p = new Path2D();
  const end = Math.min(c.tEnd, T_LAST);
  let started = false;
  for (let x = 0; x <= w; x += 1.5) {
    const t = tOfX(x / w);
    if (t > end) break;
    const yy = y(c.scale(t));
    if (started) p.lineTo(x, yy);
    else p.moveTo(x, yy);
    started = true;
    if (yy < -40) break;
  }
  if (c.fate.kind === "crunch" && end < T_LAST) p.lineTo(xOfT(end) * w, y(0));
  return p;
}

/** Evrenin genişleme eğrisi; aynı zamanda zaman kaydırıcısı. */
export function Scrubber() {
  const params = useEngine((s) => s.params);
  const preview = useEngine((s) => s.preview);
  const plate = useEngine((s) => s.plate);
  const compare = useEngine((s) => s.compare);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const dragging = useRef(false);
  const lastAria = useRef(0);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const c = canvas.current!;
      c.width = Math.round(width * dpr);
      c.height = Math.round(height * dpr);
      setSize({ w: width, h: height });
    });
    ro.observe(wrap.current!);
    return () => ro.disconnect();
  }, []);

  const model = useMemo(() => {
    const { w, h } = size;
    if (w < 10) return null;
    const c = engine.cosmology;
    const base = h - AXIS;
    const y = (a: number) => base - (Math.min(a, A_TOP * 3) / A_TOP) * (base - 4);
    const cols: Column[] = [];
    const s = {} as CosmoState;
    const end = Math.min(c.tEnd, T_LAST);
    for (let x = STEP / 2; x < w; x += STEP) {
      const t = tOfX(x / w);
      if (t > end) break;
      c.at(t, s);
      cols.push({ x, a: s.a, r: s.fr, m: s.fm, de: s.fde });
    }
    return {
      c,
      y,
      base,
      cols,
      line: polyline(c, w, y),
      twin: c.d.ode !== 0 ? polyline(engine.twin, w, y) : null,
      ghost: preview ? polyline(new Cosmology(densitiesOf(preview)), w, y) : null,
      dots: chaptersOf(c, engine.boxMpc)
        .filter((k) => k.t > 0.02)
        .map((k) => ({ x: xOfT(k.t) * w, y: y(c.scale(k.t)), t: k.t })),
      ending: Number.isFinite(c.tEnd) && c.tEnd < T_LAST ? endingOf(c).title : null,
    };
    // params değişince engine.cosmology da değişmiştir
  }, [size, params, preview]);

  useFrame((f: FrameInfo) => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !model) return;
    const { w, h } = size;
    const P = plate ? PALETTE.plate : PALETTE.dark;
    const dpr = canvas.current!.width / w;
    const { base, y, cols, c } = model;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if ("wordSpacing" in ctx) ctx.wordSpacing = "1px";
    const px = xOfT(f.t) * w;

    // Bileşim: her sütun, o andaki uzayın boyu; renkler enerjinin payı
    const bars = (past: boolean, color: string, alpha: number, pick: (k: Column) => [number, number]) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      for (const k of cols) {
        if (k.x <= px !== past) continue;
        const [lo, hi] = pick(k);
        const y0 = y(k.a * lo);
        const y1 = Math.max(-2, y(k.a * hi));
        if (y0 - y1 > 0.15) ctx.fillRect(k.x - STEP / 2 + 0.5, y1, STEP - 1.5, y0 - y1);
      }
    };
    for (const past of [false, true]) {
      const k = past ? 1 : 0.3;
      bars(past, P.heat, 0.95 * k, (q) => [0, q.r]);
      bars(past, P.pull, 0.8 * k, (q) => [q.r, q.r + q.m]);
      bars(past, P.push, 0.88 * k, (q) => (q.de >= 0 ? [q.r + q.m, 1] : [1, 1]));
      bars(past, P.pull, 0.4 * k, (q) => (q.de < 0 ? [q.r + q.m, 1] : [1, 1]));
    }
    ctx.globalAlpha = 1;

    if (model.twin) {
      ctx.strokeStyle = P.ink;
      ctx.globalAlpha = compare ? 0.95 : 0.62;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 5]);
      ctx.stroke(model.twin);
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    if (model.ghost) {
      ctx.strokeStyle = P.heat;
      ctx.lineWidth = 2;
      ctx.stroke(model.ghost);
    }
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = 1.75;
    ctx.stroke(model.line);

    for (const d of model.dots) {
      if (d.y < 4) continue;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 3, 0, 7);
      ctx.fillStyle = f.t >= d.t ? P.ink : P.bg;
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // Eksen
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = P.ink;
    ctx.fillRect(0, base, w, 1);
    ctx.globalAlpha = 1;
    ctx.font = '500 12px "Commissioner", sans-serif';
    ctx.textBaseline = "middle";
    const ty = base + 14;
    const today = c.events.today;
    const tx = today === null ? -99 : xOfT(today) * w;
    const narrow = w < 700;
    const ticks = narrow ? [10, 20, 30, 40, 200] : [5, 10, 15, 20, 25, 30, 35, 40, 60, 100, 200];
    const first = narrow ? 10 : 5;
    ctx.fillStyle = P.ink3;
    for (const t of ticks) {
      const x = xOfT(t) * w;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(Math.min(x, w - 1), base, 1, 4);
      ctx.globalAlpha = 1;
      if (Math.abs(x - tx) < 31) continue;
      const last = t === 200;
      ctx.textAlign = last ? "right" : "center";
      ctx.fillText(t === first ? `${t} milyar yıl` : String(t), last ? w - 10 : x, ty);
    }
    // 40 milyar yıldan sonra eksen logaritmik
    const bx = xOfT(T_LIN1) * w;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = P.ink;
    ctx.fillRect(bx, 12, 1, base - 12);
    ctx.globalAlpha = 1;
    if (!narrow) {
      ctx.textAlign = "left";
      ctx.fillStyle = P.ink2;
      ctx.fillText("uzak gelecek", bx + 9, 24);
    }
    ctx.fillStyle = P.ink3;
    const lx = xOfT(3.7e-4) * w;
    if (!c.fate.bounce && !narrow) {
      ctx.fillRect(lx, base, 1, 4);
      ctx.textAlign = "center";
      ctx.fillText("380 bin", Math.max(28, lx), ty);
    }
    if (today !== null && today < T_LAST) {
      ctx.fillStyle = P.ink;
      ctx.fillRect(tx, base - 5, 1, 10);
      ctx.textAlign = "center";
      ctx.fillText("bugün", tx, ty);
    }
    if (model.twin) {
      ctx.font = '500 12.5px "Commissioner", sans-serif';
      ctx.textAlign = "right";
      const label = narrow ? "karanlık enerjisiz" : "karanlık enerji olmasaydı";
      const lw = ctx.measureText(label).width;
      let xx = Math.min(w * 0.835, w - 20);
      // Son çizgisiyle çakışmasın
      const ex = xOfT(c.tEnd) * w;
      if (model.ending && ex > xx - lw - 14 && ex < xx + 14) xx = ex - 12;
      const yy = y(engine.twin.scale(tOfX(xx / w)));
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = P.bg;
      ctx.fillRect(xx - lw - 6, yy + 6, lw + 12, 20);
      ctx.globalAlpha = 1;
      ctx.fillStyle = P.ink;
      ctx.fillText(label, xx, yy + 16.5);
    }
    if (model.ending) {
      const x = xOfT(c.tEnd) * w;
      ctx.fillStyle = P.ink;
      ctx.fillRect(x, 14, 1.5, base - 14);
      ctx.font = '600 13px "Commissioner", sans-serif';
      const lw = ctx.measureText(model.ending).width;
      const right = x + lw + 12 < w;
      ctx.textAlign = right ? "left" : "right";
      ctx.fillText(model.ending, right ? x + 8 : x - 8, 22);
    }

    // Oynatma ucu
    const hy = Math.max(20, y(f.now.a));
    ctx.fillStyle = P.ink;
    ctx.fillRect(px - 0.75, hy, 1.5, base - hy + 5);
    if (compare && model.twin) {
      ctx.beginPath();
      ctx.arc(px, Math.max(20, y(f.twin.a)), 5, 0, 7);
      ctx.fillStyle = P.bg;
      ctx.fill();
      ctx.lineWidth = 1.75;
      ctx.strokeStyle = P.ink;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(px, hy, 7, 0, 7);
    ctx.fillStyle = P.ink;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, hy, 4, 0, 7);
    ctx.fillStyle = f.now.accelerating ? P.push : P.pull;
    ctx.fill();

    const now = performance.now();
    if (now - lastAria.current > 400) {
      lastAria.current = now;
      const q = age(f.t);
      wrap.current!.setAttribute("aria-valuenow", (px / w).toFixed(3));
      wrap.current!.setAttribute("aria-valuetext", `${q.value} ${q.unit}`);
    }
  });

  const locate = (e: PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - b.left) / b.width));
  };
  const showTip = (e: PointerEvent) => {
    const el = tip.current;
    if (!el || e.pointerType === "touch") return;
    const x = locate(e);
    const c = engine.cosmology;
    const t = Math.max(T_START, tOfX(x));
    if (t > c.tEnd) {
      el.style.opacity = "0";
      return;
    }
    const q = age(t);
    const a = c.scale(t);
    el.textContent = `${q.value} ${q.unit}, uzay bugünkünün ${num(a, a < 0.1 ? 3 : a < 10 ? 2 : 0)} katı`;
    el.style.opacity = "1";
    const half = el.offsetWidth / 2 + 8;
    el.style.left = `${Math.max(half, Math.min(size.w - half, x * size.w))}px`;
  };

  return (
    <div
      ref={wrap}
      role="slider"
      tabIndex={0}
      aria-label="Kozmik zaman"
      aria-valuemin={0}
      aria-valuemax={1}
      className="relative h-[calc(var(--chart-h)+26px)] w-full cursor-ew-resize touch-none focus-visible:outline-offset-[-3px]"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragging.current = true;
        engine.hold(true);
        engine.seek(tOfX(locate(e)));
      }}
      onPointerMove={(e) => {
        if (dragging.current) engine.seek(tOfX(locate(e)));
        showTip(e);
      }}
      onPointerUp={() => {
        dragging.current = false;
        engine.hold(false);
      }}
      onPointerCancel={() => {
        dragging.current = false;
        engine.hold(false);
      }}
      onPointerLeave={() => {
        if (tip.current) tip.current.style.opacity = "0";
      }}
      onKeyDown={(e) => {
        const dir = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
        if (dir) {
          e.preventDefault();
          e.stopPropagation();
          engine.seek(tOfX(xOfT(engine.info.t) + dir * (e.shiftKey ? 0.05 : 0.01)));
        } else if (e.key === "Home") engine.seek(T_START);
        else if (e.key === "End") engine.seek(T_LAST);
      }}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full [mask-image:linear-gradient(to_bottom,transparent,black_18px)]" />
      <div
        ref={tip}
        className="tnum pointer-events-none absolute -top-7 -translate-x-1/2 rounded-sm bg-ink px-2 py-0.5 text-[13px] whitespace-nowrap text-bg opacity-0 transition-opacity duration-150"
      />
    </div>
  );
}
