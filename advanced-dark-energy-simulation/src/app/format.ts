const cache = new Map<number, Intl.NumberFormat>();
const nf = (d: number) => {
  let f = cache.get(d);
  if (!f) {
    f = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
    cache.set(d, f);
  }
  return f;
};

/** Türkçe sayı; eksi işareti tipografik */
export const num = (x: number, digits = 0) => nf(digits).format(x).replace("-", "−");
export const pct = (x: number, digits = 0) => `%${num(x * 100, digits)}`;

export interface Quantity {
  value: string;
  unit: string;
}

/** Yaş: Gyr → okunur büyüklük */
export function age(t: number): Quantity {
  if (t < 9.995e-4) return { value: num(t * 1e6, t < 1e-5 ? 1 : 0), unit: "bin yıl" };
  if (t < 0.01) return { value: num(t * 1e3, 1), unit: "milyon yıl" };
  if (t < 0.9995) return { value: num(t * 1e3), unit: "milyon yıl" };
  return { value: num(t, t < 99.95 ? 1 : 0), unit: "milyar yıl" };
}

/** Bugüne göre konum */
export function relative(t: number, today: number | null): string {
  if (today === null) return "";
  const d = t - today;
  if (Math.abs(d) < 0.13) return "bugün";
  const abs = Math.abs(d);
  const s = `${num(abs, abs < 9.95 ? 1 : 0)} milyar yıl`;
  return d < 0 ? `${s} önce` : `${s} sonra`;
}

export interface Countdown extends Quantity {
  /** 10'un kuvveti olarak yazılacaksa üs */
  exp?: number;
}

/** Sona kalan süre: milyar yıldan saniyenin kırıntılarına */
export function countdown(gyr: number): Countdown {
  const s = gyr * 3.15576e16;
  const yr = gyr * 1e9;
  if (yr >= 9.5e8) return { value: num(yr / 1e9, 1), unit: "milyar yıl kaldı" };
  if (yr >= 9.5e5) return { value: num(yr / 1e6), unit: "milyon yıl kaldı" };
  if (yr >= 9500) return { value: num(yr / 1e3), unit: "bin yıl kaldı" };
  if (yr >= 1) return { value: num(yr), unit: "yıl kaldı" };
  if (s >= 2.63e6) return { value: num(s / 2.63e6), unit: "ay kaldı" };
  if (s >= 86400) return { value: num(s / 86400), unit: "gün kaldı" };
  if (s >= 3600) return { value: num(s / 3600), unit: "saat kaldı" };
  if (s >= 60) return { value: num(s / 60), unit: "dakika kaldı" };
  if (s >= 1) return { value: num(s), unit: "saniye kaldı" };
  return { value: "10", exp: Math.floor(Math.log10(Math.max(s, 1e-20))), unit: "saniye kaldı" };
}

/** Uzunluk: Mpc → ışık yılı */
export function lightYears(mpc: number): string {
  const mly = mpc * 3.26156;
  if (mly >= 995) return `${num(mly / 1000)} milyar ışık yılı`;
  if (mly >= 0.995) return `${num(mly)} milyon ışık yılı`;
  return `${num(mly * 1000)} bin ışık yılı`;
}
