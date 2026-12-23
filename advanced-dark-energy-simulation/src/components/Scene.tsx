import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { engine } from "../app/engine";
import { lightYears } from "../app/format";
import { chaptersOf, endingOf, ripStage, type Chapter } from "../app/story";
import { useEngine, useFrame } from "./useEngine";

/** WebGL tuvali ve kamera hareketleri */
export function Stage({ onMove }: { onMove: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef(0);

  useEffect(() => {
    const c = ref.current!;
    engine.attach(c);
    engine.resize();
    const ro = new ResizeObserver(() => engine.resize());
    ro.observe(c);
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      engine.camera.wheel(e.deltaY * (e.deltaMode === 1 ? 18 : 1));
      engine.poke();
      onMove();
    };
    c.addEventListener("wheel", wheel, { passive: false });
    return () => {
      ro.disconnect();
      c.removeEventListener("wheel", wheel);
      engine.detach();
    };
  }, [onMove]);

  const spread = () => {
    const [a, b] = [...points.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const release = (e: RPointerEvent) => {
    points.current.delete(e.pointerId);
    engine.camera.dragging = points.current.size > 0;
  };

  return (
    <canvas
      ref={ref}
      className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
      role="img"
      aria-label="Kozmik ağın üç boyutlu simülasyonu"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        engine.camera.dragging = true;
        if (points.current.size === 2) pinch.current = spread();
      }}
      onPointerMove={(e) => {
        const p = points.current.get(e.pointerId);
        if (!p) return;
        const dx = e.clientX - p.x;
        const dy = e.clientY - p.y;
        points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (points.current.size === 1) engine.camera.drag(dx, dy);
        else if (points.current.size === 2) {
          const s = spread();
          if (pinch.current > 0) engine.camera.scaleZoom(s / pinch.current);
          pinch.current = s;
        }
        engine.poke();
        if (Math.abs(dx) + Math.abs(dy) > 1) onMove();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onDoubleClick={() => engine.camera.reset()}
    />
  );
}

/** Zamanla değişen anlatı */
export function Caption() {
  const params = useEngine((s) => s.params);
  const ended = useEngine((s) => s.ended);
  const [now, setNow] = useState<{ id: string; title: string; text: string } | null>(null);
  const model = useMemo(
    () => ({ chapters: chaptersOf(engine.cosmology, engine.boxMpc), end: endingOf(engine.cosmology) }),
    // engine.cosmology, params ile birlikte değişir
    [params],
  );

  useFrame((f) => {
    let next: Chapter | { id: string; title: string; text: string } | null = null;
    if (ended) next = model.end;
    else {
      const rip = engine.cosmology.fate.kind === "rip" ? ripStage(f.remaining) : null;
      if (rip) next = { id: rip.title, title: rip.title, text: rip.text };
      else for (const c of model.chapters) if (f.t >= c.t) next = c;
    }
    if (next && (next.id !== now?.id || next.text !== now?.text)) setNow({ id: next.id, title: next.title, text: next.text });
  });

  if (!now) return null;
  return (
    <div key={now.id} className="caption-in max-w-[36ch]" aria-live="polite">
      <h2 className="display text-[19px] leading-tight wide:text-[22px]">{now.title}</h2>
      <p className="mt-1.5 text-[15px] leading-normal text-pretty text-ink-2 wide:text-base">{now.text}</p>
    </div>
  );
}

/** "Karanlık enerji olmasaydı": sürüklenebilir perde */
export function CompareCurtain() {
  const on = useEngine((s) => s.compare);
  const bar = useRef<HTMLDivElement>(null);
  const shown = useRef(-1);
  const drag = useRef(false);
  useFrame((f) => {
    if (bar.current && shown.current !== f.split) {
      shown.current = f.split;
      bar.current.style.left = `${f.split * 100}%`;
      bar.current.setAttribute("aria-valuenow", String(Math.round(f.split * 100)));
    }
  });
  useEffect(() => {
    shown.current = -1;
  }, [on]);
  if (!on) return null;
  return (
    <div className="pointer-events-none absolute inset-0">
      <div
        ref={bar}
        role="slider"
        tabIndex={0}
        aria-label="Karşılaştırma perdesi"
        aria-valuemin={0}
        aria-valuemax={100}
        className="pointer-events-auto absolute top-0 bottom-[calc(var(--chart-h)+26px)] w-11 -translate-x-1/2 cursor-ew-resize touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = true;
        }}
        onPointerMove={(e) => drag.current && engine.setSplit(e.clientX / window.innerWidth)}
        onPointerUp={() => (drag.current = false)}
        onPointerCancel={() => (drag.current = false)}
        onKeyDown={(e) => {
          const d = e.key === "ArrowRight" ? 0.02 : e.key === "ArrowLeft" ? -0.02 : 0;
          if (!d) return;
          e.preventDefault();
          e.stopPropagation();
          engine.setSplit(engine.info.split + d);
        }}
      >
        <div className="absolute inset-y-0 left-1/2 w-px bg-ink/80" />
        <div className="absolute top-[60%] left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-ink/80 bg-bg text-ink">
          <svg width="18" height="10" viewBox="0 0 18 10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M5 1 1 5l4 4M13 1l4 4-4 4" />
          </svg>
        </div>
        <p className="absolute right-[calc(50%+14px)] bottom-[31%] text-right text-base leading-tight font-medium whitespace-nowrap text-push [text-shadow:0_0_12px_var(--bg),0_0_4px_var(--bg)]">
          Karanlık enerjili
        </p>
        <p className="absolute bottom-[31%] left-[calc(50%+14px)] text-base leading-tight font-medium whitespace-nowrap text-pull [text-shadow:0_0_12px_var(--bg),0_0_4px_var(--bg)]">
          Karanlık enerjisiz
        </p>
      </div>
    </div>
  );
}

/** Canlı ölçek çubuğu: kamera geri çekildikçe temsil ettiği uzunluk büyür */
export function ScaleBar() {
  const line = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const last = useRef("");
  useFrame((f) => {
    const perPx = f.mpcPerPx * 3.26156; // milyon ışık yılı / piksel
    const raw = perPx * 118;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const m = raw / pow;
    const nice = (m >= 5 ? 5 : m >= 2 ? 2 : 1) * pow;
    const w = nice / perPx;
    const key = `${nice.toPrecision(3)}/${w.toFixed(0)}`;
    if (key === last.current || !Number.isFinite(w)) return;
    last.current = key;
    if (line.current) line.current.style.width = `${w.toFixed(0)}px`;
    if (text.current) text.current.textContent = lightYears(nice / 3.26156);
  });
  return (
    <div className="flex flex-col items-end text-[13px] text-ink-2" aria-hidden="true">
      <span ref={text} className="tnum" />
      <div ref={line} className="mt-1 h-[5px] border-x border-b border-ink-2" />
    </div>
  );
}
