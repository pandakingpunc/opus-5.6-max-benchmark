/**
 * Senaryo: planların zaman çizelgesi, replikler, bölümler.
 * 75 BPM → 1 ölçü = 3,2 sn. Bütün kesmeler ölçü çizgisinde, müzik de aynı ızgarada.
 */
export const BAR = 3.2;
export const DURATION = 81 * BAR; // 259,2 sn

export type Who = 'anlatici' | 'ela' | 'simit' | 'zerre' | 'karalti' | 'minik';
export interface Cue {
  who: Who;
  a: number;
  b: number;
  text: string;
  /** konuşma süresi (altyazıdan kısa olabilir) */
  say?: number;
}

export const CUES: Cue[] = [
  { who: 'anlatici', a: 2.0, b: 6.6, text: "Dedem derdi ki: İstanbul'un ışıkları, gökyüzünden ödünç alınmış." },
  { who: 'anlatici', a: 7.4, b: 11.8, text: 'Ve bir gün, gökyüzü onları geri isteyecekmiş.' },

  { who: 'ela', a: 30.0, b: 33.2, text: 'Simit, bak! Akşam yıldızı çıktı.' },
  { who: 'simit', a: 33.8, b: 35.0, text: 'Mırrr.' },
  { who: 'ela', a: 35.4, b: 38.0, text: 'Yine herkesten önce geldi.' },
  { who: 'ela', a: 39.4, b: 43.8, text: 'Dedem olsa, adını hemen söylerdi.' },
  { who: 'ela', a: 49.2, b: 50.9, text: 'Söndü mü?' },
  { who: 'ela', a: 53.0, b: 56.4, text: 'Hayır... Hepsi sönüyor!' },
  { who: 'ela', a: 57.8, b: 59.3, text: 'Bir tek o kaldı!' },

  { who: 'zerre', a: 65.7, b: 67.5, text: 'Off... Başım...' },
  { who: 'zerre', a: 69.1, b: 70.3, text: 'Hap... ŞU!' },
  { who: 'ela', a: 71.1, b: 74.6, text: 'Sen... gerçek bir yıldız mısın?' },
  { who: 'zerre', a: 75.7, b: 78.1, text: 'Adım Zerre. Son yıldız benim.' },
  { who: 'zerre', a: 78.6, b: 81.5, text: 'Karaltı, bütün kardeşlerimi yuttu.' },
  { who: 'zerre', a: 82.1, b: 85.5, text: "Beni Kız Kulesi'ne götür. Feneri yakmalıyız!" },
  { who: 'zerre', a: 85.9, b: 88.3, text: 'Fener yanarsa hepsi yolunu bulur.' },
  { who: 'ela', a: 88.5, b: 89.5, text: 'Tamam!' },

  { who: 'karalti', a: 95.0, b: 98.8, text: 'IŞIK... BANA IŞIK VER...', say: 3 },
  { who: 'ela', a: 100.8, b: 102.3, text: 'Koş, Simit!' },
  { who: 'zerre', a: 104.0, b: 106.0, text: 'Sakın arkana bakma!' },
  { who: 'ela', a: 112.5, b: 114.2, text: 'Sıkı tutun, Simit!' },
  { who: 'simit', a: 114.5, b: 116.5, text: 'MİYAAAV!', say: 1.7 },
  { who: 'zerre', a: 118.2, b: 120.6, text: 'Ela! Çatı bitiyor!' },
  { who: 'zerre', a: 122.4, b: 124.2, text: 'Bana güven!' },
  { who: 'ela', a: 124.8, b: 126.8, text: 'Güveniyorum!' },
  { who: 'ela', a: 130.2, b: 133.0, text: 'Denizin üstünde koşuyoruz!' },

  { who: 'karalti', a: 141.2, b: 144.0, text: 'SON IŞIĞI... BANA VER...', say: 2.6 },
  { who: 'ela', a: 144.4, b: 146.9, text: 'Onu sana vermem!' },
  { who: 'zerre', a: 147.4, b: 149.0, text: 'Arkamda kal!' },
  { who: 'zerre', a: 154.4, b: 157.8, text: 'Işığım... yetmiyor...', say: 2.4 },
  { who: 'ela', a: 159.8, b: 162.9, text: 'O zaman benimkini de al!' },
  { who: 'ela', a: 163.5, b: 165.4, text: 'PARLA, ZERRE!' },

  { who: 'minik', a: 173.0, b: 175.8, text: 'Karanlık... çok soğuktu.', say: 2.4 },
  { who: 'minik', a: 176.4, b: 178.9, text: 'Sadece ısınmak istedim.' },
  { who: 'ela', a: 180.2, b: 184.4, text: 'Demek sen de karanlıktan korkuyorsun.' },
  { who: 'ela', a: 187.0, b: 191.0, text: 'Bu dedemindi. Artık seni ısıtsın.' },
  { who: 'ela', a: 194.4, b: 196.2, text: 'Biliyor musun?' },
  { who: 'ela', a: 196.8, b: 200.9, text: 'Sen olmasan, yıldızları kimse göremezdi.' },
  { who: 'minik', a: 202.5, b: 204.1, text: 'Gerçekten mi?' },
  { who: 'ela', a: 204.5, b: 205.9, text: 'Gerçekten.' },

  { who: 'zerre', a: 218.2, b: 220.3, text: 'Teşekkür ederim, Ela.' },
  { who: 'ela', a: 221.0, b: 223.4, text: 'Güle güle, Zerre.' },
  { who: 'anlatici', a: 231.8, b: 234.8, text: 'O geceden beri karanlıktan korkmuyorum.' },
  { who: 'anlatici', a: 235.8, b: 237.9, text: 'Çünkü artık biliyorum:' },
  { who: 'anlatici', a: 238.3, b: 242.0, text: 'Karanlık, yıldızların evidir.' },
];

export interface Chapter {
  t: number;
  name: string;
}
export const CHAPTERS: Chapter[] = [
  { t: 0, name: 'Dedemin masalı' },
  { t: 6 * BAR, name: 'Akşam yıldızı' },
  { t: 20 * BAR, name: 'Zerre' },
  { t: 28 * BAR, name: 'Karaltı uyanıyor' },
  { t: 32 * BAR, name: 'Çatılarda' },
  { t: 42 * BAR, name: 'Kız Kulesi' },
  { t: 53 * BAR, name: 'Karanlığın içi' },
  { t: 65 * BAR, name: 'Fener' },
  { t: 72 * BAR, name: 'Yıldızların evi' },
];

/* ───────────── konuşma: harflerden dudak hareketi ───────────── */
export interface Phone {
  /** harf */
  ch: string;
  /** ağız açıklığı */
  open: number;
  round: boolean;
}
const VOWEL: Record<string, [number, boolean]> = {
  a: [1, false],
  e: [0.72, false],
  ı: [0.42, false],
  i: [0.4, false],
  o: [0.8, true],
  ö: [0.7, true],
  u: [0.45, true],
  ü: [0.42, true],
};
/** Repliğin seslendirildiği gerçek süre */
export const sayLen = (c: Cue) => Math.min(c.b - c.a - 0.1, c.say ?? Math.max(0.5, c.text.length / 13.5));

export function phoneAt(c: Cue, t: number): Phone | null {
  const d = sayLen(c);
  const u = (t - c.a) / d;
  if (u < 0 || u >= 1) return null;
  const ch = c.text[Math.floor(u * c.text.length)].toLocaleLowerCase('tr');
  const v = VOWEL[ch];
  if (v) return { ch, open: v[0], round: v[1] };
  if ('mbp'.includes(ch) || /[\s.,:!?']/.test(ch)) return { ch, open: 0, round: false };
  return { ch, open: 0.24, round: false };
}
export function speaking(who: Who | Who[], t: number): Phone | null {
  const w = Array.isArray(who) ? who : [who];
  for (const c of CUES) if (t >= c.a && t < c.b && w.includes(c.who)) return phoneAt(c, t);
  return null;
}
/** Ağız açıklığı: 12 poz/sn ızgarasında */
export function lip(who: Who, t: number): { mo: number; round: boolean } {
  const q = Math.floor(t * 12) / 12;
  const p = speaking(who, q);
  return p ? { mo: p.open, round: p.round } : { mo: 0, round: false };
}
