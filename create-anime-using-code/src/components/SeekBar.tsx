import { useCallback, useEffect, useRef, useState } from 'react';
import { renderFrame } from '../anime/film';
import type { FilmPlayer } from '../anime/player';
import { CHAPTERS, DURATION } from '../anime/script';
import { starPath } from './art';

export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const chapterAt = (t: number) => {
  let c = CHAPTERS[0];
  for (const q of CHAPTERS) if (t >= q.t - 0.01) c = q;
  return c;
};

const TW = 208;
const TH = 117;

/** Zaman çizgisi: her bölüm bir yıldız, film ilerledikçe yanar. Üzerine gelince o anın karesi canlı çizilir. */
export function SeekBar({ player, time }: { player: FilmPlayer; time: number }) {
  const bar = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ x: number; t: number; w: number } | null>(null);
  const drag = useRef(false);
  const wasPlaying = useRef(false);
  const job = useRef(0);

  const at = useCallback((clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, clientX - r.left));
    return { x, t: (x / r.width) * DURATION, w: r.width };
  }, []);

  const ht = hover?.t;
  useEffect(() => {
    if (ht === undefined) return;
    cancelAnimationFrame(job.current);
    job.current = requestAnimationFrame(() => {
      const c = thumb.current;
      const g = c?.getContext('2d');
      if (c && g) renderFrame(c, g, ht, { thumb: true, subs: false });
    });
    return () => cancelAnimationFrame(job.current);
  }, [ht]);

  const p = (time / DURATION) * 100;
  return (
    <div
      ref={bar}
      role="slider"
      tabIndex={0}
      aria-label="Film konumu"
      aria-valuemin={0}
      aria-valuemax={Math.round(DURATION)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${clock(time)}, ${chapterAt(time).name}`}
      className="group relative h-9 cursor-pointer touch-none select-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = true;
        wasPlaying.current = player.snap.phase === 'playing';
        player.pause();
        const q = at(e.clientX);
        setHover(q);
        player.seek(q.t, true);
      }}
      onPointerMove={(e) => {
        const q = at(e.clientX);
        setHover(q);
        if (drag.current) player.seek(q.t, true);
      }}
      onPointerUp={(e) => {
        if (!drag.current) return;
        drag.current = false;
        player.seek(at(e.clientX).t);
        if (wasPlaying.current) player.play();
        if (e.pointerType !== 'mouse') setHover(null);
      }}
      onPointerCancel={() => {
        drag.current = false;
        setHover(null);
      }}
      onPointerLeave={() => !drag.current && setHover(null)}
    >
      <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/25 transition-[height] duration-150 group-hover:h-1.5">
        {hover && <div className="absolute inset-y-0 left-0 bg-white/30" style={{ width: `${(hover.t / DURATION) * 100}%` }} />}
        <div className="absolute inset-y-0 left-0 bg-star" style={{ width: `${p}%` }} />
      </div>
      {CHAPTERS.slice(1).map((c) => {
        const lit = time >= c.t;
        return (
          <svg
            key={c.t}
            viewBox="-12 -12 24 24"
            className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 transition-transform duration-300 sm:h-5 sm:w-5"
            style={{ left: `${(c.t / DURATION) * 100}%`, transform: `scale(${lit ? 1 : 0.72})` }}
            aria-hidden="true"
          >
            <path d={starPath(11, 4, 4)} fill={lit ? '#ffe0a0' : '#8f88bd'} stroke="#0b0a24" strokeWidth="2.4" paintOrder="stroke" />
          </svg>
        );
      })}
      <svg
        viewBox="-14 -14 28 28"
        className="pointer-events-none absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_8px_rgba(255,214,130,.9)]"
        style={{ left: `${p}%` }}
        aria-hidden="true"
      >
        <path d={starPath(12, 6, 5)} fill="#fff8e2" stroke="#c4662c" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute bottom-10 w-52 -translate-x-1/2"
          style={{ left: Math.max(TW / 2, Math.min(hover.w - TW / 2, hover.x)) }}
        >
          <canvas ref={thumb} width={TW * 2} height={TH * 2} className="block w-full rounded-lg shadow-[0_8px_30px_rgba(5,4,15,.7)]" />
          <p className="mt-1.5 text-center text-sm font-extrabold [text-shadow:0_1px_4px_rgba(5,4,15,.9)]">
            {chapterAt(hover.t).name} <span className="font-medium text-mist">{clock(hover.t)}</span>
          </p>
        </div>
      )}
    </div>
  );
}
