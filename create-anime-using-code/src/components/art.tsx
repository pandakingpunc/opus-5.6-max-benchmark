import type { ReactNode } from 'react';
import { letters } from '../anime/fx';
import { GLYPH } from '../anime/glyphs';

/** Film başlığı: filmdeki harflerin aynısı, O'nun içinde son yıldız */
export function TitleArt({ className }: { className?: string }) {
  const { list, width } = letters('SON YILDIZ', 30);
  const o = list[1];
  return (
    <svg viewBox={`-30 -800 ${width + 60} 860`} className={className} role="img" aria-label="Son Yıldız">
      <defs>
        <linearGradient id="harf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf4" />
          <stop offset=".55" stopColor="#ffeec2" />
          <stop offset="1" stopColor="#ffc98a" />
        </linearGradient>
        <radialGradient id="hale">
          <stop offset="0" stopColor="#ffe9b4" stopOpacity=".75" />
          <stop offset="1" stopColor="#ffe9b4" stopOpacity="0" />
        </radialGradient>
      </defs>
      {list.map((l, i) => (
        <path key={i} d={GLYPH[l.ch].d} transform={`translate(${l.x} 0)`} fill="url(#harf)" />
      ))}
      <circle cx={o.x + o.w / 2} cy={-360} r={330} fill="url(#hale)" />
      <path className="yildiz" transform={`translate(${o.x + o.w / 2} -360)`} d={starPath(150, 68, 5)} fill="#fffaf0" />
    </svg>
  );
}

export function starPath(R: number, r: number, n: number, cx = 0, cy = 0) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const q = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`;
  }
  return `${d}Z`;
}

const Svg = ({ children, size = 26 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
export const PlayIcon = ({ size }: { size?: number }) => (
  <Svg size={size}>
    <path d="M7.5 4.6v14.8c0 .8.9 1.3 1.6.9l11.3-7.4c.6-.4.6-1.3 0-1.7L9.1 3.7c-.7-.4-1.6.1-1.6.9Z" fill="currentColor" stroke="none" />
  </Svg>
);
export const PauseIcon = ({ size }: { size?: number }) => (
  <Svg size={size}>
    <rect x="5.5" y="4" width="4.6" height="16" rx="1.6" fill="currentColor" stroke="none" />
    <rect x="13.9" y="4" width="4.6" height="16" rx="1.6" fill="currentColor" stroke="none" />
  </Svg>
);
export const VolumeIcon = ({ level }: { level: number }) => (
  <Svg>
    <path d="M4 9.5v5h3.2L12 18.6V5.4L7.2 9.5H4Z" fill="currentColor" />
    {level === 0 ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.6 9.2a4 4 0 0 1 0 5.6" />}
    {level > 0.5 && <path d="M18.3 6.6a7.7 7.7 0 0 1 0 10.8" />}
  </Svg>
);
export const SubsIcon = () => (
  <Svg>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M6.8 12.2h4.4M13.6 12.2h3.6M6.8 15.4h7.2M16.2 15.4h1" />
  </Svg>
);
export const VoiceIcon = () => (
  <Svg>
    <path d="M20 11.5c0 4-3.6 7-8 7-1 0-1.9-.1-2.8-.4L4.5 20l1.3-3.7A6.7 6.7 0 0 1 4 11.5c0-4 3.6-7 8-7s8 3 8 7Z" />
    <path d="M9 10.3v2.4M12 9.3v4.4M15 10.3v2.4" />
  </Svg>
);
export const DownloadIcon = ({ size }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12 4v10.5m0 0 4.2-4.2M12 14.5l-4.2-4.2M5 19.5h14" />
  </Svg>
);
export const FullIcon = ({ on }: { on: boolean }) => (
  <Svg>
    {on ? (
      <path d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M15 4v3.5A1.5 1.5 0 0 0 16.5 9H20M9 20v-3.5A1.5 1.5 0 0 0 7.5 15H4M15 20v-3.5a1.5 1.5 0 0 1 1.5-1.5H20" />
    ) : (
      <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M20 9V5.5A1.5 1.5 0 0 0 18.5 4H15M4 15v3.5A1.5 1.5 0 0 0 5.5 20H9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15" />
    )}
  </Svg>
);
export const CloseIcon = () => (
  <Svg>
    <path d="m6 6 12 12M18 6 6 18" />
  </Svg>
);
