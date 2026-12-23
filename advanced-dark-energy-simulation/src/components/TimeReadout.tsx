import { useRef } from "react";
import { engine } from "../app/engine";
import { age, countdown, num, relative } from "../app/format";
import { useFrame } from "./useEngine";

const put = (el: HTMLElement | null, s: string) => {
  if (el && el.textContent !== s) el.textContent = s;
};

/**
 * Büyük saat. Harf genişliği evrenin ölçek çarpanına bağlıdır: rakamlar
 * uzayla birlikte genişler, Büyük Yırtılma'da birbirinden kopar.
 */
export function TimeReadout() {
  const box = useRef<HTMLDivElement>(null);
  const value = useRef<HTMLSpanElement>(null);
  const exp = useRef<HTMLElement>(null);
  const unit = useRef<HTMLSpanElement>(null);
  const rel = useRef<HTMLSpanElement>(null);
  const size = useRef<HTMLElement>(null);
  const trend = useRef<HTMLElement>(null);
  const temp = useRef<HTMLElement>(null);

  useFrame((f) => {
    const c = engine.cosmology;
    const a = f.now.a;
    const ripping = c.fate.kind === "rip" && f.remaining < 1.4;
    if (ripping) {
      const q = countdown(f.remaining);
      const over = f.remaining === 0;
      put(value.current, over ? "0" : q.value);
      put(exp.current, !over && q.exp !== undefined ? num(q.exp) : "");
      put(unit.current, over ? "zaman bitti" : q.unit);
      put(rel.current, "");
    } else {
      const q = age(f.t);
      put(value.current, q.value);
      put(exp.current, "");
      put(unit.current, q.unit);
      put(rel.current, f.t > 0.5 ? relative(f.t, c.events.today) : "");
    }
    const el = box.current;
    if (el) {
      const w = Math.max(50, Math.min(150, 100 + 25 * Math.log2(a)));
      const key = `"wdth" ${w.toFixed(1)}, "wght" 540`;
      if (el.style.fontVariationSettings !== key) el.style.fontVariationSettings = key;
      const tear = ripping ? Math.max(0, Math.min(1, -Math.log10(Math.max(f.remaining, 1e-30)) / 26)) : 0;
      const ls = tear > 0.01 ? `${(tear * 0.42).toFixed(3)}em` : "-0.02em";
      if (el.style.letterSpacing !== ls) el.style.letterSpacing = ls;
    }
    put(
      size.current,
      a < 0.01
        ? `1/${num(1 / a)}`
        : a < 99.5
          ? `${num(a, a < 0.095 ? 3 : 2)}×`
          : a < 1e6
            ? `${num(a)}×`
            : "sonsuza gidiyor",
    );
    const contracting = f.now.H < 0;
    put(trend.current, contracting ? "büzülüyor" : f.now.accelerating ? "hızlanıyor" : "yavaşlıyor");
    if (trend.current) {
      const color = contracting || !f.now.accelerating ? "var(--pull)" : "var(--push)";
      if (trend.current.style.color !== color) trend.current.style.color = color;
    }
    const T = f.now.T;
    put(temp.current, T < 0.01 ? "0 K" : `${num(T, T < 9.95 ? (T < 0.095 ? 2 : 1) : 0)} K`);
  });

  return (
    <div>
      <div
        ref={box}
        className="tnum font-display text-[clamp(60px,12.5dvh,128px)] leading-[0.84] whitespace-nowrap"
        style={{ fontVariationSettings: '"wdth" 50, "wght" 540' }}
      >
        <span ref={value} />
        <sup ref={exp} className="align-super text-[0.42em] tracking-normal" />
      </div>
      <p className="mt-3 text-lg leading-tight wide:text-xl">
        <span ref={unit} /> <span ref={rel} className="text-ink-2" />
      </p>
      <dl className="mt-3 grid grid-cols-[auto_auto_auto] justify-start gap-x-6 text-[15px] leading-tight wide:mt-4 [&>div]:min-w-[74px]">
        <div>
          <dt className="text-[13px] text-ink-3">Uzayın boyu</dt>
          <dd ref={size} className="mt-0.5" />
        </div>
        <div>
          <dt className="text-[13px] text-ink-3">Genişleme</dt>
          <dd ref={trend} className="mt-0.5 font-medium" />
        </div>
        <div>
          <dt className="text-[13px] text-ink-3">Sıcaklık</dt>
          <dd ref={temp} className="mt-0.5" />
        </div>
      </dl>
    </div>
  );
}
