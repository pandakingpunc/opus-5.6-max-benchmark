import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { drone } from "./app/audio";
import { engine } from "./app/engine";
import { num } from "./app/format";
import { Dials, Fate, Universes } from "./components/Controls";
import { Evidence } from "./components/Evidence";
import { FateMap } from "./components/FateMap";
import {
  CameraIcon,
  CloseIcon,
  DiceIcon,
  HelpIcon,
  HideIcon,
  LatticeIcon,
  PauseIcon,
  PlateIcon,
  PlayIcon,
  RestartIcon,
  SoundOffIcon,
  SoundOnIcon,
  SplitIcon,
} from "./components/icons";
import { InfoDialog } from "./components/InfoDialog";
import { Caption, CompareCurtain, ScaleBar, Stage } from "./components/Scene";
import { Scrubber } from "./components/Scrubber";
import { TimeReadout } from "./components/TimeReadout";
import { useEngine, useFrame } from "./components/useEngine";
import { cn } from "./utils/cn";

type Sheet = "universes" | "map" | "evidence" | null;

const SPEEDS = [0.5, 1, 2, 4];

function useMedia(q: string) {
  const [on, set] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const f = () => set(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [q]);
  return on;
}

function IconButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "group relative flex size-11 items-center justify-center transition-colors hover:text-ink",
        pressed ? "text-ink" : "text-ink-2",
      )}
    >
      {children}
      {pressed && <span className="absolute bottom-1.5 h-0.5 w-4 bg-push" />}
      <span className="pointer-events-none absolute top-full right-0 z-10 hidden bg-ink px-2 py-0.5 text-[13px] whitespace-nowrap text-bg opacity-0 transition-opacity delay-200 group-hover:opacity-100 group-focus-visible:opacity-100 wide:block">
        {label}
      </span>
    </button>
  );
}

function Action({
  icon,
  children,
  onClick,
  pressed,
  disabled,
}: {
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      disabled={disabled}
      className={cn(
        "flex h-11 items-center gap-2 border px-3.5 text-[15px] whitespace-nowrap transition-colors disabled:text-ink-3 wide:h-10",
        pressed ? "border-ink bg-ink text-bg" : "border-line bg-bg/55 text-ink enabled:hover:border-ink",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function Transport() {
  const playing = useEngine((s) => s.playing);
  const ended = useEngine((s) => s.ended);
  const speed = useEngine((s) => s.speed);
  const [busy, setBusy] = useState(false);
  useFrame((f) => {
    if (f.buffering !== busy) setBusy(f.buffering);
  });
  return (
    <div className="pointer-events-auto flex items-center">
      <button
        type="button"
        onClick={() => engine.play()}
        aria-label={playing ? "Duraklat" : ended ? "Baştan oynat" : "Oynat"}
        className="flex size-12 items-center justify-center rounded-full bg-ink text-bg transition-transform active:scale-95"
      >
        {playing ? <PauseIcon /> : ended ? <RestartIcon /> : <PlayIcon />}
      </button>
      <button
        type="button"
        onClick={() => engine.restart()}
        aria-label="Baştan başlat"
        className="flex size-11 items-center justify-center text-ink-2 hover:text-ink"
      >
        <RestartIcon />
      </button>
      <button
        type="button"
        onClick={() => engine.setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])}
        className="tnum h-11 px-1.5 text-[15px] text-ink-2 hover:text-ink"
        aria-label={`Oynatma hızı ${num(speed, speed < 1 ? 1 : 0)} kat, değiştir`}
      >
        {num(speed, speed < 1 ? 1 : 0)}×
      </button>
      {busy && <span className="ml-2 text-[13px] text-ink-2">Kozmik ağ hesaplanıyor</span>}
    </div>
  );
}

function Exposure() {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(-1);
  useFrame((f) => {
    const v = f.exposure > 0.02 && f.exposure < 1 ? f.exposure : 0;
    if (v === last.current || !ref.current) return;
    last.current = v;
    ref.current.style.opacity = v ? "1" : "0";
    ref.current.style.setProperty("--p", `${(v * 100).toFixed(0)}%`);
  });
  return (
    <div
      ref={ref}
      className="pointer-events-none absolute top-0 left-0 h-0.5 w-full opacity-0 transition-opacity duration-500 [background:linear-gradient(to_right,var(--heat)_var(--p),transparent_var(--p))]"
      aria-hidden="true"
    />
  );
}

export default function App() {
  const wide = useMedia("(min-width: 1180px)");
  const compare = useEngine((s) => s.compare);
  const hasPush = useEngine((s) => Math.abs(s.params.Ode) > 0.004);
  const view = useEngine((s) => s.view);
  const plate = useEngine((s) => s.plate);
  const error = useEngine((s) => s.error);
  const [clean, setClean] = useState(false);
  const [info, setInfo] = useState(false);
  const [sound, setSound] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [evidence, setEvidence] = useState(false);
  const [hint, setHint] = useState(true);
  const moved = useCallback(() => setHint(false), []);

  useEffect(() => {
    document.documentElement.dataset.plate = String(plate);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", plate ? "#ece6d9" : "#08080b");
  }, [plate]);

  useEffect(() => {
    if (clean) engine.setLensShift(0, 0);
    else if (wide) engine.setLensShift(evidence ? -0.12 : 0.02, 0.17);
    else engine.setLensShift(0, sheet ? 0.42 : 0.02);
  }, [clean, wide, evidence, sheet]);

  useEffect(() => {
    if (!hasPush) engine.setCompare(false);
  }, [hasPush]);

  useEffect(() => {
    if (!wide) setEvidence(false);
    else setSheet(null);
  }, [wide]);

  useFrame((f) => drone.update(f, engine.getState().playing));

  useEffect(() => {
    const t = setTimeout(() => setHint(false), 14000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("dialog") || el instanceof HTMLInputElement) return;
      const button = el instanceof HTMLButtonElement;
      if (e.key === " " && !button) {
        e.preventDefault();
        engine.play();
      } else if (e.key === "ArrowRight") engine.seek(engine.info.t + (e.shiftKey ? 2 : 0.4));
      else if (e.key === "ArrowLeft") engine.seek(engine.info.t - (e.shiftKey ? 2 : 0.4));
      else if (e.key === "k" || e.key === "K")
        engine.setCompare(!engine.getState().compare && Math.abs(engine.getState().params.Ode) > 0.004);
      else if (e.key === "g" || e.key === "G")
        engine.setView(engine.getState().view === "physical" ? "comoving" : "physical");
      else if (e.key === "n" || e.key === "N") engine.setPlate(!engine.getState().plate);
      else if (e.key === "h" || e.key === "H") setClean((c) => !c);
      else if (e.key === "Escape") {
        setClean(false);
        setSheet(null);
        setEvidence(false);
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);

  const photo = async () => {
    const b = await engine.capture();
    if (!b) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = `evren-${num(engine.info.t, 1)}-milyar-yil.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const toggleSound = () => {
    setSound(!sound);
    void drone.toggle(!sound);
  };

  const compareButton = (
    <Action icon={<SplitIcon />} pressed={compare} disabled={!hasPush} onClick={() => engine.setCompare(!compare)}>
      Karanlık enerji olmasaydı
    </Action>
  );
  const viewButton = (
    <Action
      icon={<LatticeIcon />}
      pressed={view === "comoving"}
      onClick={() => engine.setView(view === "comoving" ? "physical" : "comoving")}
    >
      Genişlemeyi gizle
    </Action>
  );
  const newButton = (
    <Action icon={<DiceIcon />} onClick={() => engine.newUniverse()}>
      Yeni evren
    </Action>
  );

  return (
    <div className="fixed inset-0 overflow-hidden select-none">
      <Stage onMove={moved} />
      {error && (
        <div className="absolute inset-0 flex items-center justify-center p-8">
          <p className="max-w-[44ch] text-center text-ink-2">
            {error === "webgl2"
              ? "Tarayıcınız WebGL 2 açamadı, bu yüzden üç boyutlu sahne çizilemiyor. Zaman eğrisi, kader haritası ve süpernova verisi yine de çalışıyor."
              : "Ekran kartınız sahnenin gerektirdiği kayan noktalı çizimi desteklemiyor. Zaman eğrisi, kader haritası ve süpernova verisi yine de çalışıyor."}
          </p>
        </div>
      )}
      <Exposure />

      {!clean && (
        <>
          <div className="scrim-bottom pointer-events-none absolute inset-x-0 bottom-0 h-[calc(var(--chart-h)+120px)]" />
          {wide ? (
            <>
              <div className="scrim-left pointer-events-none absolute inset-y-0 left-0 w-[460px]" />
              <div className="scrim-right pointer-events-none absolute inset-y-0 right-0 w-[430px]" />
            </>
          ) : (
            <div className="scrim-top pointer-events-none absolute inset-x-0 top-0 h-[330px]" />
          )}
          <CompareCurtain />

          {/* Sol: zaman, anlatı, evrenler */}
          <div className="pointer-events-none absolute top-0 left-0 flex flex-col px-5 pt-4 wide:w-[400px] wide:px-8 wide:pt-6">
            <h1 className="display text-base leading-tight wide:text-lg">Karanlık Enerji</h1>
            <div className="mt-5 wide:mt-[clamp(20px,4.6dvh,48px)]">
              <TimeReadout />
            </div>
            <div className="mt-4 min-h-[96px] wide:mt-6 wide:min-h-[122px]">
              <Caption />
            </div>
            {wide && (
              <div className="pointer-events-auto mt-[clamp(10px,2.6dvh,28px)]">
                <Universes />
              </div>
            )}
          </div>

          {/* Sağ: araçlar ve kader haritası */}
          <div className="absolute top-0 right-0 flex justify-end pt-1.5 pr-1.5 wide:pt-3 wide:pr-5">
            {wide && (
              <>
                <IconButton label={sound ? "Sesi kapat" : "Sesi aç"} pressed={sound} onClick={toggleSound}>
                  {sound ? <SoundOnIcon /> : <SoundOffIcon />}
                </IconButton>
                <IconButton label="Negatif cam plaka" pressed={plate} onClick={() => engine.setPlate(!plate)}>
                  <PlateIcon />
                </IconButton>
                <IconButton label="Görüntüyü kaydet" onClick={photo}>
                  <CameraIcon />
                </IconButton>
                <IconButton label="Arayüzü gizle (H)" onClick={() => setClean(true)}>
                  <HideIcon />
                </IconButton>
              </>
            )}
            <IconButton label="Nasıl çalışıyor?" onClick={() => setInfo(true)}>
              <HelpIcon />
            </IconButton>
          </div>

          {wide && (
            <div className="pointer-events-none absolute top-[26px] right-[372px]">
              <ScaleBar />
            </div>
          )}
          {wide && (
            <aside className="scroll absolute top-[64px] right-0 max-h-[calc(100dvh-var(--chart-h)-92px)] w-[340px] overflow-y-auto pr-8 pl-2">
              <FateMap />
              <div className="mt-3">
                <Fate />
              </div>
              <div className="mt-2.5">
                <Dials />
              </div>
              <button
                type="button"
                aria-expanded={evidence}
                onClick={() => setEvidence(!evidence)}
                className="mt-2 flex min-h-9 w-full items-center gap-2 text-left text-[15px] text-heat hover:text-ink"
              >
                <svg width="16" height="10" viewBox="0 0 16 10" aria-hidden="true">
                  <ellipse cx="8" cy="5" rx="7" ry="3.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                {evidence ? "Süpernova verisini gizle" : "Gerçek süpernova verisini göster"}
              </button>
            </aside>
          )}
          {wide && evidence && (
            <section
              className="sheet sheet-in scroll absolute top-[64px] right-[348px] max-h-[calc(100dvh-var(--chart-h)-160px)] w-[420px] overflow-y-auto border border-line p-5"
              aria-label="Süpernova kanıtı"
            >
              <div className="mb-2 flex items-start justify-between gap-4">
                <h2 className="display text-[22px] leading-tight">Kanıt</h2>
                <button
                  type="button"
                  aria-label="Kapat"
                  className="-mt-2 -mr-2 flex size-10 items-center justify-center text-ink-2 hover:text-ink"
                  onClick={() => setEvidence(false)}
                >
                  <CloseIcon />
                </button>
              </div>
              <Evidence />
            </section>
          )}

          {/* Alt: oynatma ve zaman eğrisi */}
          <div className="absolute inset-x-0 bottom-0">
            {wide ? (
              <>
                <div className="mb-3 flex justify-center gap-2 pr-[350px] pl-[320px]">
                  {compareButton}
                  {viewButton}
                  {newButton}
                </div>
                <div className="absolute bottom-[calc(26px+var(--chart-h)*0.26)] left-7 z-10">
                  <Transport />
                </div>
              </>
            ) : (
              <div className="mb-2 flex items-end justify-between gap-4 px-4">
                <Transport />
                <ScaleBar />
              </div>
            )}
            {!wide && (
              <div className="scroll mb-1 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
                <Action icon={null} pressed={sheet === "universes"} onClick={() => setSheet(sheet === "universes" ? null : "universes")}>
                  Evrenler
                </Action>
                <Action icon={null} pressed={sheet === "map"} onClick={() => setSheet(sheet === "map" ? null : "map")}>
                  Kader haritası
                </Action>
                <Action icon={null} pressed={sheet === "evidence"} onClick={() => setSheet(sheet === "evidence" ? null : "evidence")}>
                  Kanıt
                </Action>
                {compareButton}
                {viewButton}
                {newButton}
                <Action icon={<PlateIcon />} pressed={plate} onClick={() => engine.setPlate(!plate)}>
                  Negatif
                </Action>
                <Action icon={sound ? <SoundOnIcon /> : <SoundOffIcon />} pressed={sound} onClick={toggleSound}>
                  Ses
                </Action>
                <Action icon={<HideIcon />} onClick={() => setClean(true)}>
                  Arayüzü gizle
                </Action>
              </div>
            )}
            <Scrubber />
          </div>

          {hint && wide && (
            <p className="caption-in pointer-events-none absolute bottom-[calc(var(--chart-h)+96px)] left-[calc(50%-15px)] -translate-x-1/2 text-[15px] text-ink-2">
              Döndürmek için sürükleyin, yaklaşmak için kaydırın
            </p>
          )}

          {!wide && sheet && (
            <section
              className="sheet sheet-in scroll absolute inset-x-0 bottom-0 z-20 max-h-[66dvh] overflow-y-auto border-t border-line px-5 pt-4 pb-8 [--map-h:236px]"
              aria-label={sheet === "universes" ? "Evrenler" : sheet === "map" ? "Kader haritası" : "Kanıt"}
            >
              <button
                type="button"
                aria-label="Kapat"
                className="absolute top-2 right-2 z-10 flex size-11 items-center justify-center text-ink-2"
                onClick={() => setSheet(null)}
              >
                <CloseIcon />
              </button>
              {sheet === "universes" && (
                <>
                  <Universes />
                  <div className="mt-5">
                    <Fate />
                  </div>
                </>
              )}
              {sheet === "map" && (
                <div className="space-y-5">
                  <FateMap />
                  <Fate />
                  <Dials />
                </div>
              )}
              {sheet === "evidence" && (
                <>
                  <h2 className="display mb-2 text-[22px] leading-tight">Kanıt</h2>
                  <Evidence />
                </>
              )}
            </section>
          )}
        </>
      )}

      {clean && (
        <>
          <CompareCurtain />
          <button
            type="button"
            onClick={() => setClean(false)}
            aria-label="Arayüzü göster"
            className="absolute top-3 right-5 flex size-11 items-center justify-center text-ink-3 hover:text-ink"
          >
            <HideIcon />
          </button>
        </>
      )}
      <InfoDialog open={info} onClose={() => setInfo(false)} />
    </div>
  );
}
