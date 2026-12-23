import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { engine } from "../app/engine";
import { num, pct } from "../app/format";
import { deDensity, omegaRadiation } from "../physics/cosmology";
import { chiGrid } from "../physics/supernova";
import { contour } from "./contour";
import { PALETTE } from "./palette";
import { useEngine } from "./useEngine";

const X0 = 0;
const X1 = 1.5;
const Y0 = -1;
const Y1 = 1.8;
const GX = 64;
const GY = 74;

/** Geçmişte (a<1) ve gelecekte (a>1) E²'nin en küçük, normalize değeri */
function fateFields(w0: number, wa: number) {
  const make = (lo: number, hi: number, n: number) => {
    const rows: [number, number, number, number][] = [];
    for (let i = 1; i <= n; i++) {
      const a = Math.exp(lo + ((hi - lo) * i) / n);
      const m = 1 / (a * a * a);
      const k = 1 / (a * a);
      const f = deDensity(a, w0, wa);
      const s = 1 / Math.max(m, k, f);
      rows.push([m * s, k * s, f * s, 0]);
    }
    return rows;
  };
  const past = make(0, -5, 46);
  const future = make(0, 9, 60);
  const min = (rows: [number, number, number, number][], om: number, ok: number, ode: number) => {
    let v = 9;
    for (const [m, k, f] of rows) {
      const e = om * m + ok * k + ode * f;
      if (e < v) v = e;
    }
    return v;
  };
  const p = new Float32Array(GX * GY);
  const q = new Float32Array(GX * GY);
  for (let j = 0; j < GY; j++)
    for (let i = 0; i < GX; i++) {
      const om = X0 + ((X1 - X0) * i) / (GX - 1);
      const ode = Y0 + ((Y1 - Y0) * j) / (GY - 1);
      const ok = 1 - om - ode;
      p[j * GX + i] = min(past, om, ok, ode);
      q[j * GX + i] = min(future, om, ok, ode);
    }
  return { p, q };
}

/**
 * Ωm–ΩΛ düzlemi: her nokta başka bir evren. Renk o evrenin kaderini,
 * çizgiler gerçek süpernova verisinin izin verdiği bölgeyi gösterir.
 */
export function FateMap() {
  const params = useEngine((s) => s.params);
  const plate = useEngine((s) => s.plate);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { w0, wa } = params;

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(wrap.current!);
    return () => ro.disconnect();
  }, []);

  const fields = useMemo(() => fateFields(w0, wa), [w0, wa]);
  const chi = useMemo(() => chiGrid(0, 0.9, 46, -0.2, 1.5, 52, w0, wa), [w0, wa]);

  useEffect(() => {
    const { w, h } = size;
    const cv = canvas.current;
    if (!cv || w < 10) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const ctx = cv.getContext("2d")!;
    const P = plate ? PALETTE.plate : PALETTE.dark;
    const X = (om: number) => ((om - X0) / (X1 - X0)) * w;
    const Y = (o: number) => h - ((o - Y0) / (Y1 - Y0)) * h;

    // Bölgeler: 1x çözünürlükte boya, sınırları keskin çiz
    const iw = Math.round(w);
    const ih = Math.round(h);
    const img = ctx.createImageData(iw, ih);
    const { p, q } = fields;
    const rip = wa > 1e-6 || (Math.abs(wa) <= 1e-6 && w0 < -1 - 1e-6);
    const classAt = (om: number, ode: number) => {
      const u = ((om - X0) / (X1 - X0)) * (GX - 1);
      const v = ((ode - Y0) / (Y1 - Y0)) * (GY - 1);
      const i = Math.max(0, Math.min(GX - 2, Math.floor(u)));
      const j = Math.max(0, Math.min(GY - 2, Math.floor(v)));
      const fu = u - i;
      const fv = v - j;
      const s = (g: Float32Array) =>
        (g[j * GX + i] * (1 - fu) + g[j * GX + i + 1] * fu) * (1 - fv) +
        (g[(j + 1) * GX + i] * (1 - fu) + g[(j + 1) * GX + i + 1] * fu) * fv;
      if (s(p) < 0) return "bounce" as const;
      if (s(q) < 0 && !(ode > 0.02 && om < 1 && s(q) > -0.004)) return "crunch" as const;
      if (om + (1 + 3 * w0) * ode < 0) return rip && ode > 0 ? ("rip" as const) : ("accel" as const);
      return "decel" as const;
    };
    for (let y = 0, o = 0; y < ih; y++) {
      const ode = Y1 - ((y + 0.5) / ih) * (Y1 - Y0);
      for (let x = 0; x < iw; x++, o += 4) {
        const k = classAt(X0 + ((x + 0.5) / iw) * (X1 - X0), ode);
        let c = P[k];
        if (k === "bounce" && (x + y) % 7 === 0) c = P.decel;
        img.data[o] = c[0];
        img.data[o + 1] = c[1];
        img.data[o + 2] = c[2];
        img.data[o + 3] = 255;
      }
    }
    const off = document.createElement("canvas");
    off.width = iw;
    off.height = ih;
    off.getContext("2d")!.putImageData(img, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if ("wordSpacing" in ctx) ctx.wordSpacing = "1px";
    ctx.drawImage(off, 0, 0, w, h);

    const gx = (i: number) => (i / (GX - 1)) * w;
    const gy = (j: number) => h - (j / (GY - 1)) * h;
    ctx.strokeStyle = P.ink;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.stroke(contour(p, GX, GY, 0, gx, gy));
    ctx.stroke(contour(q, GX, GY, -1e-4, gx, gy));

    // Düz evren çizgisi
    ctx.setLineDash([2, 4]);
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(1));
    ctx.lineTo(X(1.5), Y(-0.5));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Süpernova güven bölgeleri: %68, %95, %99,7
    const cx = (i: number) => X((i / 45) * 0.9);
    const cy = (j: number) => Y(-0.2 + (j / 51) * 1.7);
    [11.83, 6.18, 2.3].forEach((lv, i) => {
      ctx.strokeStyle = P.heat;
      ctx.lineWidth = i === 2 ? 1.75 : 1.1;
      ctx.globalAlpha = [0.5, 0.75, 1][i];
      ctx.stroke(contour(chi.v, chi.nx, chi.ny, chi.min + lv, cx, cy));
    });
    ctx.globalAlpha = 1;

    // Yazılar
    ctx.font = '500 12.5px "Commissioner", sans-serif';
    ctx.textBaseline = "middle";
    const label = (text: string[], om: number, o: number, k: string, align: CanvasTextAlign = "center") => {
      if (classAt(om, o) !== k) return;
      ctx.textAlign = align;
      ctx.fillStyle = P.ink;
      text.forEach((s, i) => ctx.fillText(s, X(om), Y(o) + (i - (text.length - 1) / 2) * 14));
    };
    label(["geri çöker"], 0.86, -0.62, "crunch");
    label(["sonsuza dek", "hızlanır"], 1.02, 1.16, "accel");
    label(["sonunda", "yırtılır"], 1.02, 1.16, "rip");
    label(["yavaşlar"], 1.22, w0 < -1.3 ? 0.14 : 0.27, "decel");
    if (h > 210) label(["Patlama", "yok"], 0.17, 1.62, "bounce");
    ctx.save();
    ctx.translate(X(1.2), Y(-0.2) + 11);
    ctx.rotate(Math.atan2(h / (Y1 - Y0), w / (X1 - X0)));
    ctx.fillStyle = P.ink2;
    ctx.textAlign = "center";
    ctx.fillText("düz evren", 0, 0);
    ctx.restore();

    ctx.font = '500 11.5px "Commissioner", sans-serif';
    ctx.fillStyle = P.ink2;
    ctx.textAlign = "center";
    for (const v of [0.5, 1]) {
      ctx.fillText(num(v, 1), X(v), h - 9);
      ctx.fillRect(X(v), h - 3, 1, 3);
    }
    ctx.textAlign = "right";
    ctx.font = '500 13px "Commissioner", sans-serif';
    ctx.fillStyle = P.pull;
    ctx.fillText("Madde →", w - 8, h - 10);
    ctx.font = '500 11.5px "Commissioner", sans-serif';
    ctx.fillStyle = P.ink2;
    ctx.textAlign = "left";
    for (const v of [0, 1]) {
      ctx.fillText(num(v), 7, Y(v) - 0.5);
      ctx.fillRect(0, Y(v), 3, 1);
    }
  }, [size, fields, chi, plate, w0, wa]);

  const drag = useRef(false);
  const move = (e: PointerEvent) => {
    const b = wrap.current!.getBoundingClientRect();
    const or = omegaRadiation(params.H0);
    const u = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width));
    const v = Math.max(0, Math.min(1, 1 - (e.clientY - b.top) / b.height));
    let Om = Math.max(0.01, X0 + u * (X1 - X0));
    let Ode = Y0 + v * (Y1 - Y0);
    // Düz evren çizgisi mıknatıslıdır
    const off = Om + Ode - 1;
    if (Math.abs(off) < 0.03) {
      Om = Math.max(0.01, Om - off / 2);
      Ode = 1 - Om - or;
    }
    if (Math.abs(Ode) < 0.012) Ode = 0;
    engine.setParams({ ...engine.getState().params, Om, Ode });
  };

  const flat = Math.abs(1 - params.Om - params.Ode) < 2e-3;
  const total = params.Om + params.Ode;
  const left = `${((params.Om - X0) / (X1 - X0)) * 100}%`;
  const top = `${(1 - (params.Ode - Y0) / (Y1 - Y0)) * 100}%`;

  return (
    <div>
      <p className="mb-1 text-[13px] font-medium text-push">↑ Karanlık enerji</p>
      <div
        ref={wrap}
        className="relative h-[var(--map-h)] w-full cursor-crosshair touch-none overflow-hidden"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = true;
          move(e);
        }}
        onPointerMove={(e) => drag.current && move(e)}
        onPointerUp={() => (drag.current = false)}
        onPointerCancel={() => (drag.current = false)}
      >
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
        <div className="pointer-events-none absolute inset-y-0 w-px bg-ink/35" style={{ left }} />
        <div className="pointer-events-none absolute inset-x-0 h-px bg-ink/35" style={{ top }} />
        <div
          className="pointer-events-none absolute size-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-ink"
          style={{ left, top }}
        />
        <label className="sr-only">
          Madde oranı
          <input
            type="range"
            min={0.01}
            max={X1}
            step={0.01}
            value={params.Om}
            onChange={(e) => engine.setParams({ ...params, Om: +e.target.value })}
          />
        </label>
        <label className="sr-only">
          Karanlık enerji oranı
          <input
            type="range"
            min={Y0}
            max={Y1}
            step={0.01}
            value={params.Ode}
            onChange={(e) => engine.setParams({ ...params, Ode: +e.target.value })}
          />
        </label>
      </div>
      <p className="tnum mt-1.5 text-[13px] leading-snug text-ink-2">
        <span className="text-pull">{pct(params.Om, 1)}</span> madde,{" "}
        <span className="text-push">{pct(params.Ode, 1).replace("%−", "−%")}</span> karanlık enerji,{" "}
        {flat ? "düz uzay" : total > 1 ? "kapalı uzay" : "açık uzay"}
      </p>
    </div>
  );
}
