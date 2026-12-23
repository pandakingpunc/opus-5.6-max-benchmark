import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { FilmPlayer, type Snap } from './anime/player';
import { DURATION } from './anime/script';
import { ExportPanel } from './components/ExportPanel';
import { SeekBar, chapterAt, clock } from './components/SeekBar';
import { CloseIcon, DownloadIcon, FullIcon, PauseIcon, PlayIcon, SubsIcon, TitleArt, VoiceIcon, VolumeIcon } from './components/art';
import { fontsReady } from './fonts';

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<FilmPlayer | null>(null);
  const [snap, setSnap] = useState<Snap | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let alive = true;
    void fontsReady.then(() => {
      if (!alive || !canvas.current || !host.current) return;
      const p = new FilmPlayer(canvas.current, host.current, setSnap);
      player.current = p;
      setSnap(p.snap);
    });
    return () => {
      alive = false;
      player.current?.destroy();
      player.current = null;
    };
  }, []);

  const watching = snap?.phase === 'playing' || snap?.phase === 'paused';
  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#05040f]">
      <div ref={host} className="absolute inset-0 grid place-items-center">
        <canvas ref={canvas} className={`block transition-opacity duration-700 ${snap ? 'opacity-100' : 'opacity-0'}`} aria-label="Son Yıldız filmi" />
      </div>
      {snap && player.current && (watching ? <Watch player={player.current} snap={snap} onExport={() => setExporting(true)} modal={exporting} /> : <Poster player={player.current} snap={snap} onExport={() => setExporting(true)} />)}
      {exporting && snap && player.current && <ExportPanel player={player.current} snap={snap} onClose={() => setExporting(false)} />}
    </main>
  );
}

/* ───────────── bekleme ekranı ───────────── */
function Poster({ player, snap, onExport }: { player: FilmPlayer; snap: Snap; onExport: () => void }) {
  const waiting = snap.phase === 'waiting';
  const pct = Math.round(snap.music * 100);
  return (
    <section className="scrim absolute inset-0 flex flex-col justify-between px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:px-12 wide:justify-center wide:px-[6vw]">
      <h1 className="w-full max-w-md wide:w-[min(43vw,46rem)] wide:max-w-none">
        <TitleArt className="block w-full overflow-visible" />
      </h1>
      <div className="wide:mt-6 wide:max-w-[33rem]">
        <p className="text-lg text-star sm:text-xl">bir İstanbul masalı</p>
        <p className="mt-3 max-w-[34rem] text-base leading-relaxed text-mist sm:text-lg">
          Yıldızlar birer birer sönerken Ela, kedisi Simit ve gökten düşen son yıldız, Kız Kulesi'nin fenerini yakmak için çatılarda koşuya çıkıyor.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => player.play()}
            aria-busy={waiting}
            className="relative inline-flex min-h-14 items-center gap-3 overflow-hidden rounded-full bg-star py-3 pr-7 pl-5 text-lg font-extrabold text-ink transition-colors hover:bg-white"
          >
            {waiting && <span className="absolute inset-y-0 left-0 bg-ember transition-[width] duration-300" style={{ width: `${pct}%` }} />}
            <span className="relative flex items-center gap-3">
              <PlayIcon size={26} />
              {waiting ? `Müzik besteleniyor, %${pct}` : snap.phase === 'ended' ? 'Tekrar izle' : 'Filmi izle'}
            </span>
          </button>
          <button type="button" onClick={onExport} className="inline-flex min-h-14 items-center gap-2.5 rounded-full bg-white/12 px-6 text-lg font-extrabold backdrop-blur-sm transition-colors hover:bg-white/22">
            <DownloadIcon size={22} /> MP4 indir
          </button>
        </div>
        <p className="mt-5 text-sm text-mist/85">
          {Math.floor(DURATION / 60)} dk {Math.floor(DURATION % 60)} sn, Türkçe altyazılı. Sesi aç. Film kısa ışık parlamaları içerir.
        </p>
      </div>
    </section>
  );
}

/* ───────────── izleme ───────────── */
function Btn({ label, onClick, on, children }: { label: string; onClick: () => void; on?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={on}
      className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/15 ${on === false ? 'text-white/55' : 'text-white'}`}
    >
      {children}
      {on && <span className="absolute bottom-0.5 h-1 w-4 rounded-full bg-star" />}
    </button>
  );
}

function Watch({ player, snap, onExport, modal }: { player: FilmPlayer; snap: Snap; onExport: () => void; modal: boolean }) {
  const playing = snap.phase === 'playing';
  const [active, setActive] = useState(true);
  const [full, setFull] = useState(false);
  const timer = useRef(0);
  const tap = useRef(0);

  const wake = useCallback(() => {
    setActive(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setActive(false), 2600);
  }, []);
  useEffect(() => {
    wake();
    return () => clearTimeout(timer.current);
  }, [wake]);

  const fullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        // telefonda yatay kadraja geç
        const o = screen.orientation as ScreenOrientation & { lock?: (s: string) => Promise<void> };
        await o.lock?.('landscape').catch(() => {});
      }
    } catch {
      /* tarayıcı izin vermedi */
    }
  }, []);
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);

  useEffect(() => {
    if (modal) return;
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const onButton = e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement;
      if ((k === ' ' && !onButton) || k === 'k') player.toggle();
      else if (k === 'arrowright' && !(e.target instanceof HTMLInputElement)) player.seek(player.snap.time + 5);
      else if (k === 'arrowleft' && !(e.target instanceof HTMLInputElement)) player.seek(player.snap.time - 5);
      else if (k === 'f') void fullscreen();
      else if (k === 'm') player.setMuted(!player.snap.muted);
      else if (k === 'c') player.setSubs(!player.snap.subs);
      else return;
      e.preventDefault();
      wake();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [player, wake, fullscreen, modal]);

  const show = active || !playing;
  const vol = snap.muted ? 0 : snap.volume;
  return (
    <div
      className={`absolute inset-0 ${show ? '' : 'cursor-none'}`}
      onPointerMove={(e) => e.pointerType === 'mouse' && wake()}
      onFocus={wake}
    >
      {/* görüntü alanı: farede tıkla-duraklat, dokunmada denetimleri aç */}
      <div
        className="absolute inset-0"
        onPointerUp={(e) => {
          if (e.pointerType !== 'mouse') {
            if (show && playing) {
              clearTimeout(timer.current);
              setActive(false);
            } else wake();
            return;
          }
          const now = performance.now();
          if (now - tap.current < 280) void fullscreen();
          tap.current = now;
          player.toggle();
          wake();
        }}
      />
      {!playing && (
        <button
          type="button"
          onClick={() => player.play()}
          aria-label="Devam et"
          className="absolute top-1/2 left-1/2 grid h-20 w-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink/65 text-star backdrop-blur-sm transition-colors hover:bg-ink/85"
        >
          <PlayIcon size={42} />
        </button>
      )}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/95 via-ink/60 to-transparent px-4 pt-14 pb-[max(.6rem,env(safe-area-inset-bottom))] transition-opacity duration-300 sm:px-8 ${show ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        inert={!show}
      >
        <SeekBar player={player} time={snap.time} />
        <div className="flex items-center gap-0.5 sm:gap-1.5">
          <Btn label={playing ? 'Duraklat (boşluk)' : 'Oynat (boşluk)'} onClick={() => player.toggle()}>
            {playing ? <PauseIcon /> : <PlayIcon />}
          </Btn>
          <div className="flex items-center">
            <Btn label={snap.muted ? 'Sesi aç (M)' : 'Sesi kapat (M)'} onClick={() => player.setMuted(!snap.muted)}>
              <VolumeIcon level={vol} />
            </Btn>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={vol}
              onChange={(e) => player.setVolume(+e.target.value)}
              aria-label="Ses düzeyi"
              className="ses hidden w-24 md:block"
              style={{ '--v': `${vol * 100}%` } as React.CSSProperties}
            />
          </div>
          <p className="ml-2 min-w-0 truncate text-[0.95rem] tabular-nums md:ml-4">
            {clock(snap.time)} <span className="text-mist/80">/ {clock(DURATION)}</span>
            <span className="ml-4 hidden font-extrabold sm:inline">{chapterAt(snap.time).name}</span>
          </p>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <Btn label="Altyazı (C)" on={snap.subs} onClick={() => player.setSubs(!snap.subs)}>
              <SubsIcon />
            </Btn>
            <Btn label="Karakter sesleri" on={snap.voices} onClick={() => player.setVoices(!snap.voices)}>
              <VoiceIcon />
            </Btn>
            <Btn label="MP4 indir" onClick={onExport}>
              <DownloadIcon />
            </Btn>
            <Btn label={full ? 'Tam ekrandan çık (F)' : 'Tam ekran (F)'} onClick={fullscreen}>
              <FullIcon on={full} />
            </Btn>
            <Btn label="Filmi kapat" onClick={() => player.exit()}>
              <CloseIcon />
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
