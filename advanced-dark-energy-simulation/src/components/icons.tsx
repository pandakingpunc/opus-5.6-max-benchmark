import type { ReactNode, SVGProps } from "react";

const Svg = ({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...p}
  >
    {children}
  </svg>
);

export const PlayIcon = () => (
  <Svg>
    <path d="M6.5 4.2v11.6L15.8 10z" fill="currentColor" stroke="none" />
  </Svg>
);
export const PauseIcon = () => (
  <Svg>
    <path d="M6 4.5h2.6v11H6zM11.4 4.5H14v11h-2.6z" fill="currentColor" stroke="none" />
  </Svg>
);
export const RestartIcon = () => (
  <Svg>
    <path d="M4.2 10a5.8 5.8 0 1 0 1.9-4.3" />
    <path d="M6.4 2.6v3.4h3.4" />
  </Svg>
);
export const SoundOnIcon = () => (
  <Svg>
    <path d="M3.5 7.8h2.8L10 4.6v10.8l-3.7-3.2H3.5z" />
    <path d="M12.8 7.4a3.7 3.7 0 0 1 0 5.2M15 5.2a6.8 6.8 0 0 1 0 9.6" />
  </Svg>
);
export const SoundOffIcon = () => (
  <Svg>
    <path d="M3.5 7.8h2.8L10 4.6v10.8l-3.7-3.2H3.5z" />
    <path d="m13 8 4 4M17 8l-4 4" />
  </Svg>
);
export const CameraIcon = () => (
  <Svg>
    <path d="M3 6.6h3l1.3-2h5.4l1.3 2h3v8.8H3z" />
    <circle cx="10" cy="10.8" r="2.7" />
  </Svg>
);
export const PlateIcon = () => (
  <Svg>
    <circle cx="10" cy="10" r="6.6" />
    <path d="M10 3.4a6.6 6.6 0 0 1 0 13.2z" fill="currentColor" stroke="none" />
  </Svg>
);
export const HideIcon = () => (
  <Svg>
    <path d="M3 7V3.8h3.2M17 7V3.8h-3.2M3 13v3.2h3.2M17 13v3.2h-3.2" />
  </Svg>
);
export const HelpIcon = () => (
  <Svg>
    <path d="M7.4 7.6a2.7 2.7 0 1 1 4 2.4c-.9.5-1.4 1-1.4 2" />
    <path d="M10 14.9v.1" strokeWidth="2" />
  </Svg>
);
export const CloseIcon = () => (
  <Svg>
    <path d="m5 5 10 10M15 5 5 15" />
  </Svg>
);
export const DiceIcon = () => (
  <Svg>
    <path d="M10 3v3.2M10 13.8V17M3 10h3.2M13.8 10H17M5 5l2.3 2.3M12.7 12.7 15 15M15 5l-2.3 2.3M7.3 12.7 5 15" />
  </Svg>
);
export const SplitIcon = () => (
  <Svg>
    <path d="M10 3v14" />
    <path d="M7.6 5.4A5 5 0 0 0 7.6 14.6" />
    <path d="M12.4 7.2a3 3 0 0 1 0 5.6" strokeDasharray="1.6 2.2" />
  </Svg>
);
export const LatticeIcon = () => (
  <Svg>
    <path d="M7 3.5v13M13 3.5v13M3.5 7h13M3.5 13h13" />
  </Svg>
);
