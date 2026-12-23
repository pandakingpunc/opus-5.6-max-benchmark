import { useEffect, useMemo, useRef, useState } from "react";
import { engine } from "../app/engine";
import { num } from "../app/format";
import { densitiesOf, omegaRadiation } from "../physics/cosmology";
import { bestFlat, chi2, residualCurve, SN_BINS, SN_COUNT, SN_POINTS } from "../physics/supernova";
import { PALETTE } from "./palette";
import { useEngine } from "./useEngine";

const Z0 = 0.0101;
const Z1 = 2.3;
const M0 = -0.45;
const M1 = 1.12;
const ZS = Array.from({ length: 70 }, (_, i) => Z0 * Math.pow(Z1 / Z0, i / 69));

/** Gerçek süpernovalarla Hubble diyagramı; eğri, haritadaki noktayla birlikte oynar. */
export function Evidence() {
  const params = useEngine((s) => s.params);
  const plate = useEngine((s) => s.plate);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(wrap.current!);
    return () => ro.disconnect();
  }, []);

  const best = useMemo(() => bestFlat(), []);
  const d = useMemo(() => densitiesOf(params), [params]);
  const delta = useMemo(() => chi2(d) - best.chi2, [d, best]);

  // Nokta bulutu değişmez: bir kez çiz, sonra kopyala
  const cloud = useMemo(() => {
    const { w, h } = size;
    if (w < 10) return null;
    const P = plate ? PALETTE.plate : PALETTE.dark;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = document.createElement("canvas");
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const g = c.getContext("2d")!;
    g.scale(dpr, dpr);
    g.fillStyle = P.ink;
    g.globalAlpha = plate ? 0.3 : 0.27;
    for (const s of SN_POINTS) {
      const x = (Math.log(s.z / Z0) / Math.log(Z1 / Z0)) * w;
      const y = h - 22 - ((s.dm - M0) / (M1 - M0)) * (h - 22);
      if (y < 0 || y > h - 22) continue;
      g.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
    }
    return c;
  }, [size, plate]);

  useEffect(() => {
    const { w, h } = size;
    const cv = canvas.current;
    if (!cv || !cloud) return;
    const P = plate ? PALETTE.plate : PALETTE.dark;
    cv.width = cloud.width;
    cv.height = cloud.height;
    const g = cv.getContext("2d")!;
    const dpr = cloud.width / w;
    g.drawImage(cloud, 0, 0);
    g.scale(dpr, dpr);
    const X = (z: number) => (Math.log(z / Z0) / Math.log(Z1 / Z0)) * w;
    const Y = (m: number) => h - 22 - ((m - M0) / (M1 - M0)) * (h - 22);

    g.strokeStyle = P.ink;
    g.globalAlpha = 0.75;
    g.setLineDash([5, 5]);
    g.lineWidth = 1.25;
    g.beginPath();
    g.moveTo(0, Y(0));
    g.lineTo(w, Y(0));
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
    g.font = '500 12.5px "Commissioner", sans-serif';
    g.fillStyle = P.ink;
    g.textAlign = "right";
    g.fillText("karanlık enerjisiz beklenti", w - 4, Y(0) + 17);

    const c = residualCurve(d, ZS);
    if (c) {
      g.strokeStyle = P.push;
      g.lineWidth = 2.5;
      g.lineJoin = "round";
      g.beginPath();
      c.forEach((m, i) => (i ? g.lineTo(X(ZS[i]), Y(m)) : g.moveTo(X(ZS[i]), Y(m))));
      g.stroke();
    }
    for (const s of SN_BINS) {
      g.strokeStyle = P.ink;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(X(s.z), Y(s.dm - s.err));
      g.lineTo(X(s.z), Y(s.dm + s.err));
      g.stroke();
      g.beginPath();
      g.arc(X(s.z), Y(s.dm), 3.4, 0, 7);
      g.fillStyle = P.ink;
      g.fill();
    }

    g.fillStyle = P.ink;
    g.globalAlpha = 0.45;
    g.fillRect(0, h - 22, w, 1);
    g.globalAlpha = 1;
    g.fillStyle = P.ink3;
    g.font = '500 12px "Commissioner", sans-serif';
    for (const z of [0.03, 0.1, 0.3, 1]) {
      g.textAlign = "center";
      g.fillText(num(z, z < 0.1 ? 2 : z < 1 ? 1 : 0), X(z), h - 6);
      g.fillRect(X(z), h - 22, 1, 4);
    }
    g.textAlign = "left";
    g.fillText("yakın", 0, h - 6);
    g.textAlign = "right";
    g.fillText("uzak", w, h - 6);
  }, [size, cloud, d, plate]);

  const verdict = !Number.isFinite(delta)
    ? { text: "Bu evrende uzak süpernovalar hiç görülemezdi.", tone: "text-ink" }
    : delta < 4
      ? { text: "Bu evren gözlemlerle uyumlu.", tone: "text-ink" }
      : delta < 14
        ? { text: "Bu evren gözlemlerle zorlanıyor.", tone: "text-heat" }
        : { text: "Gözlemler bu evreni dışlıyor.", tone: "text-push" };

  return (
    <div>
      <p className="text-[15px] leading-snug text-ink-2">
        Tip Ia süpernovaların gerçek parlaklığı bilinir. 1998'de uzaktakilerin beklenenden sönük olduğu görüldü: daha
        uzaktaydılar, çünkü genişleme hızlanmıştı.
      </p>
      <p className="mt-3 mb-1 text-[13px] text-ink-2">↑ Beklenenden daha sönük</p>
      <div ref={wrap} className="relative h-[clamp(150px,27dvh,236px)] w-full">
        <canvas
          ref={canvas}
          className="absolute inset-0 h-full w-full"
          role="img"
          aria-label={`${SN_COUNT} süpernovanın uzaklığa göre parlaklık farkı ve seçili evrenin öngörüsü`}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className={`text-[15px] font-medium ${verdict.tone}`}>{verdict.text}</p>
        <p className="tnum text-[13px] text-ink-2">
          Δχ² = {Number.isFinite(delta) ? num(Math.max(0, delta), delta < 10 ? 1 : 0) : "∞"}
        </p>
      </div>
      <button
        type="button"
        className="mt-3 h-10 border border-line px-4 text-[15px] transition-colors hover:border-ink"
        onClick={() =>
          engine.tweenTo({ H0: 67.4, Om: best.Om, Ode: 1 - best.Om - omegaRadiation(67.4), w0: -1, wa: 0 })
        }
      >
        En iyi uyuma git
      </button>
      <p className="mt-3 text-[13px] leading-snug text-ink-3">
        {num(SN_COUNT)} ışık eğrisi, Pantheon+ kataloğu. Uyum, tam kovaryans matrisiyle tarayıcınızda hesaplanıyor.
      </p>
    </div>
  );
}
