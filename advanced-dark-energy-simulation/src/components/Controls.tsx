import { useMemo, type CSSProperties, type ReactNode } from "react";
import { engine } from "../app/engine";
import { num } from "../app/format";
import { PRESETS } from "../app/presets";
import { fateText } from "../app/story";
import { T_LAST } from "../app/timeline";
import { Cosmology, densitiesOf, type CosmoParams } from "../physics/cosmology";
import { useEngine } from "./useEngine";

// ------------------------------------------------------------- kaydırıcılar

interface DialProps {
  label: ReactNode;
  value: number;
  text: string;
  min: number;
  max: number;
  step: number;
  marks: number[];
  onChange: (v: number) => void;
}

function Dial({ label, value, text, min, max, step, marks, onChange }: DialProps) {
  const at = (v: number) => ((v - min) / (max - min)) * 100;
  return (
    <label className="grid h-8 grid-cols-[112px_1fr_44px] items-center gap-x-2.5 text-[15px] leading-tight">
      <span>{label}</span>
      <span className="relative block">
        {marks.map((m) => (
          <span
            key={m}
            className="pointer-events-none absolute top-[8px] h-3 w-px bg-ink-3"
            style={{ left: `calc(${at(m)}% + ${8 - at(m) * 0.16}px)` }}
          />
        ))}
        <input
          type="range"
          className="range relative block"
          style={{ "--fill": `${at(value)}%` } as CSSProperties}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const v = +e.target.value;
            onChange(marks.find((m) => Math.abs(m - v) < (max - min) * 0.012) ?? v);
          }}
        />
      </span>
      <span className="tnum text-right font-medium">{text}</span>
    </label>
  );
}

function pushHint(w0: number, wa: number) {
  if (wa < -0.004) return "İtme zamanla zayıflıyor.";
  if (wa > 0.004) return "İtme zamanla güçleniyor.";
  if (w0 < -1.004) return "Hayalet enerji: uzay büyüdükçe yoğunlaşır.";
  if (w0 > -0.996) return "Uzay büyüdükçe seyrelen bir enerji.";
  return "Kozmolojik sabit: uzay büyüse de seyrelmez.";
}

export function Dials() {
  const p = useEngine((s) => s.params);
  const set = (q: Partial<CosmoParams>) => engine.setParams({ ...p, ...q });
  return (
    <div>
      <Dial
        label={
          <>
            İtme türü, w<sub>0</sub>
          </>
        }
        value={p.w0}
        text={num(p.w0, 2)}
        min={-2}
        max={-0.2}
        step={0.01}
        marks={[-1, -0.803]}
        onChange={(w0) => set({ w0 })}
      />
      <Dial
        label={
          <>
            Değişimi, w<sub>a</sub>
          </>
        }
        value={p.wa}
        text={num(p.wa, 2)}
        min={-1.6}
        max={0.8}
        step={0.01}
        marks={[0, -0.72]}
        onChange={(wa) => set({ wa })}
      />
      <Dial
        label={
          <>
            Hubble hızı, H<sub>0</sub>
          </>
        }
        value={p.H0}
        text={num(p.H0, 1)}
        min={50}
        max={90}
        step={0.1}
        marks={[67.4, 73]}
        onChange={(H0) => set({ H0 })}
      />
      <p className="text-[13px] leading-snug text-ink-3">{pushHint(p.w0, p.wa)}</p>
    </div>
  );
}

// ------------------------------------------------------------------- kader

export function Fate() {
  useEngine((s) => s.params);
  const c = engine.cosmology;
  const f = fateText(c);
  const today = c.events.today;
  const tone = f.tone === "push" ? "text-push" : f.tone === "pull" ? "text-pull" : "text-ink";
  return (
    <div>
      <p className="text-[13px] leading-tight text-ink-3">Bu evrenin sonu</p>
      <p className={`display mt-1 text-[21px] leading-tight ${tone}`}>{f.title}</p>
      <p className="mt-1 text-[15px] leading-snug text-pretty text-ink-2">{f.text}</p>
      {today !== null && !c.fate.bounce && today < 12.4 && (
        <p className="mt-1.5 text-[15px] leading-snug text-ink-2">
          Bugün {num(today, 1)} milyar yaşında olurdu: bilinen en yaşlı yıldızlardan genç.
        </p>
      )}
    </div>
  );
}

// --------------------------------------------------------------- evrenler

const GLYPH_W = 46;
const GLYPH_H = 22;

function glyph(p: CosmoParams) {
  const c = new Cosmology(densitiesOf(p));
  const end = Math.min(c.tEnd, T_LAST);
  const pts: string[] = [];
  for (let x = 0; x <= GLYPH_W; x += 1) {
    const t = Math.max(0.001, (x / GLYPH_W) * 40);
    if (t > end) break;
    const y = GLYPH_H - 1 - (c.scale(t) / 3) * (GLYPH_H - 2);
    pts.push(`${x},${Math.max(-2, y).toFixed(1)}`);
    if (y < 0) break;
  }
  if (c.fate.kind === "crunch") pts.push(`${((end / 40) * GLYPH_W).toFixed(1)},${GLYPH_H - 1}`);
  return pts.join(" ");
}

export function Universes({ onPick }: { onPick?: () => void }) {
  const active = useEngine((s) => s.presetId);
  const items = useMemo(() => PRESETS.map((p) => ({ ...p, d: glyph(p.params) })), []);
  const note = PRESETS.find((p) => p.id === active)?.note ?? "Haritada kendi evreninizi kurdunuz.";
  return (
    <div>
      <h2 className="text-[13px] text-ink-3">Evrenler</h2>
      <ul className="mt-1 -ml-2" onPointerLeave={() => engine.setPreview(null)}>
        {items.map((p) => {
          const on = p.id === active;
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={on}
                className={`flex h-9 w-full max-w-[268px] items-center gap-3 px-2 text-left text-[15px] transition-colors wide:h-[clamp(28px,3.7dvh,33px)] ${
                  on ? "text-ink" : "text-ink-2 hover:text-ink"
                }`}
                onPointerEnter={(e) => e.pointerType === "mouse" && engine.setPreview(on ? null : p.params)}
                onClick={() => {
                  engine.setPreview(null);
                  engine.applyPreset(p.id);
                  onPick?.();
                }}
              >
                <svg
                  width={GLYPH_W}
                  height={GLYPH_H}
                  viewBox={`0 0 ${GLYPH_W} ${GLYPH_H}`}
                  className={`shrink-0 overflow-hidden ${on ? "text-push" : "text-ink-3"}`}
                  aria-hidden="true"
                >
                  <polyline points={p.d} fill="none" stroke="currentColor" strokeWidth={on ? 2.25 : 1.5} />
                </svg>
                <span className={on ? "font-medium" : ""}>{p.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 max-w-[36ch] text-[13px] leading-snug text-ink-3 wide:[@media(max-height:790px)]:hidden">{note}</p>
    </div>
  );
}
