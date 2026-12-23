export interface Palette {
  ink: string;
  ink2: string;
  ink3: string;
  pull: string;
  push: string;
  heat: string;
  bg: string;
  /** Kader haritası bölgeleri, RGB */
  accel: [number, number, number];
  rip: [number, number, number];
  decel: [number, number, number];
  crunch: [number, number, number];
  bounce: [number, number, number];
}

export const PALETTE: { dark: Palette; plate: Palette } = {
  dark: {
    ink: "#efe8dc",
    ink2: "#bdb6aa",
    ink3: "#938c81",
    pull: "#8cc2ff",
    push: "#ff6047",
    heat: "#ffc774",
    bg: "#08080b",
    accel: [66, 20, 18],
    rip: [120, 30, 22],
    decel: [29, 30, 36],
    crunch: [16, 45, 80],
    bounce: [13, 13, 16],
  },
  plate: {
    ink: "#17191d",
    ink2: "#44464a",
    ink3: "#66645f",
    pull: "#1c4f91",
    push: "#b02a18",
    heat: "#9a6207",
    bg: "#ece6d9",
    accel: [233, 196, 183],
    rip: [219, 150, 133],
    decel: [219, 213, 199],
    crunch: [177, 199, 222],
    bounce: [236, 231, 220],
  },
};
