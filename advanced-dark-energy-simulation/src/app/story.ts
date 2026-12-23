import type { Cosmology, CosmoState } from "../physics/cosmology";
import { SECONDS_PER_GYR } from "./engine";
import { num, pct } from "./format";
import { T_LAST, T_START } from "./timeline";

export interface Chapter {
  id: string;
  t: number;
  title: string;
  text: string;
}

/** f(t) koşulunun ilk sağlandığı an */
function firstTime(c: Cosmology, from: number, to: number, f: (s: CosmoState) => boolean): number | null {
  const s = {} as CosmoState;
  const n = 260;
  let prev = from;
  for (let i = 1; i <= n; i++) {
    const t = from * Math.pow(to / from, i / n);
    if (f(c.at(t, s))) {
      let lo = prev;
      let hi = t;
      for (let k = 0; k < 24; k++) {
        const m = 0.5 * (lo + hi);
        if (f(c.at(m, s))) hi = m;
        else lo = m;
      }
      return hi;
    }
    prev = t;
  }
  return null;
}

/** Bölümler sabit tarihlere değil, seçilen evrenin kendi fiziğine bağlıdır. */
export function chaptersOf(c: Cosmology, boxMpc: number): Chapter[] {
  const e = c.events;
  const out: Chapter[] = [];
  const add = (id: string, t: number | null, title: string, text: string) => {
    if (t !== null && t < Math.min(c.tEnd, T_LAST + 1)) out.push({ id, t, title, text });
  };
  const hasPush = c.d.ode > 0.004;
  const kind = c.fate.kind;
  const stop = Math.min(c.tMax * 0.999, T_LAST);

  if (c.fate.bounce) {
    add(
      "bounce",
      T_START,
      "Sıçrama",
      "Bu evrende Büyük Patlama yok. Sonsuz geçmişten büzülerek geldi, burada en küçük hâline ulaştı ve geri sekti.",
    );
  } else {
    add(
      "plasma",
      T_START,
      "Kızgın başlangıç",
      "Evren o kadar sıcak ki ışık serbestçe yol alamıyor. Bu küre evrenin tamamı değil, izlediğimiz küçük bir parçası.",
    );
    add(
      "cmb",
      e.recombination,
      "İlk ışık",
      "Atomlar oluştu ve uzay saydamlaştı. O gün yola çıkan ışık bugün hâlâ bize ulaşıyor: kozmik mikrodalga arka plan.",
    );
    add("dark", 0.007, "Karanlık çağ", "Işıma soğudu, henüz tek bir yıldız yok. Karanlık madde sessizce topaklanıyor.");
    add("stars", e.firstStars, "İlk yıldızlar", "En yoğun düğümlerde gaz çöktü, ilk gökadalar yandı.");
    add(
      "web",
      c.timeOfA(0.21),
      "Kozmik ağ örülüyor",
      hasPush
        ? "Kütleçekim maddeyi ipliklere ve düğümlere topluyor. Her yer mavi, çünkü çekim her noktada üstün."
        : "Kütleçekim maddeyi ipliklere ve düğümlere topluyor. Karanlık enerji olmadığı için her yer hep mavi kalacak.",
    );
  }
  if (hasPush) {
    add(
      "voids",
      firstTime(c, 0.3, stop, (s) => s.balance < 0.72),
      "İlk kızıl boşluklar",
      "En boş bölgelerde madde iyice seyreldi. Orada karanlık enerji artık çekimden güçlü.",
    );
    add(
      "accel",
      e.accelStart,
      "Genişleme hızlanıyor",
      "Evrenin ortalamasında itme çekimi geçti. Milyarlarca yıldır yavaşlayan genişleme hızlanmaya başladı.",
    );
    add(
      "takeover",
      e.deTakeover,
      "Çoğunluk karanlık enerjide",
      "Uzay büyüdükçe madde seyreliyor, karanlık enerji ise neredeyse hiç seyrelmiyor. Terazi tersine döndü.",
    );
  } else if (e.today !== null) {
    add(
      "brake",
      e.today * 0.45,
      "Hep yavaşlayan genişleme",
      "İtme yok. Kütleçekim genişlemeyi sürekli frenliyor, kozmik ağ büyümeyi hiç bırakmıyor.",
    );
  }
  if (e.today !== null) {
    const s = c.at(e.today);
    add(
      "today",
      e.today - 0.12,
      "Bugün",
      s.fde > 0.02
        ? `Karanlık enerjinin payı ${pct(s.fde)}. Kızıl alanlar uzayın çoğunu kapladı, mavi yalnızca kümelerde ve ipliklerde kaldı.`
        : `Evren bugünkü büyüklüğüne ${num(e.today, 1)} milyar yaşında ulaştı.`,
    );
    if (kind === "freeze") {
      add(
        "frozen",
        e.today + 7,
        "Ağ donuyor",
        "Yeni kümeler artık oluşamıyor. Birbirine bağlı olanlar bir arada kalıyor, ötekiler uzaklaşıyor.",
      );
    }
  }
  if (kind === "rip" && e.today !== null && Number.isFinite(c.tEnd)) {
    add(
      "surge",
      e.today + (c.tEnd - e.today) * 0.32,
      "Uzay kontrolden çıkıyor",
      "Bu evrende karanlık enerji uzay büyüdükçe yoğunlaşıyor. Genişleme hızı durmadan artıyor.",
    );
    add(
      "closing",
      firstTime(c, e.today + 0.5, stop, (s) => s.horizon / boxMpc < 1.6),
      "Ufuk üstümüze geliyor",
      "Görebildiğimiz evren küçülüyor. Çizginin ötesinde kalan her şey sonsuza dek kayıp.",
    );
  }
  if (hasPush)
    add(
      "fade",
      e.accelStop,
      "İtme zayıflıyor",
      "Karanlık enerji seyreldi ve hızlanma durdu. Genişleme yeniden yavaşlıyor.",
    );
  add("turn", e.turnaround, "Genişleme durdu", "Evren en büyük hâline ulaştı. Buradan sonra uzay geri büzülüyor.");
  if (kind === "crunch" && Number.isFinite(c.tEnd)) {
    add(
      "warm",
      c.tEnd - Math.min(4, c.tEnd * 0.12),
      "Gökyüzü ısınıyor",
      "Gökadalar birbirine yaklaşıyor, arka plan ışıması her an biraz daha ısınıyor.",
    );
  }
  if (kind === "freeze") {
    add(
      "horizon",
      firstTime(c, 14, T_LAST, (s) => s.horizon / boxMpc < 0.52),
      "Ufuk kapanıyor",
      "Çizgiyi geçen gökadaların yayacağı ışık bize bir daha asla ulaşamayacak.",
    );
    add(
      "alone",
      firstTime(c, 14, T_LAST, (s) => s.horizon / boxMpc < 0.03),
      "Yalnız ada",
      "Görünür evrende tek bir küme kaldı. Buradaki gökbilimciler evrenin genişlediğini asla keşfedemez.",
    );
  }
  return out.sort((a, b) => a.t - b.t);
}

export function endingOf(c: Cosmology): Chapter {
  const base = { id: "end", t: Math.min(c.tEnd, T_LAST) };
  switch (c.fate.kind) {
    case "rip":
      return {
        ...base,
        title: "Büyük Yırtılma",
        text: "Uzay her noktada sonsuz hızla açıldı. Zaman burada bitiyor.",
      };
    case "crunch":
      return {
        ...base,
        title: "Büyük Çöküş",
        text: "Bütün madde ve uzay yeniden kızgın, sonsuz yoğun bir hâle kapandı.",
      };
    case "freeze":
      return {
        ...base,
        title: "Büyük Donma",
        text: "Yaklaşık yüz trilyon yıl sonra son yıldızlar da söner. Geriye soğuk, karanlık ve hep büyüyen bir uzay kalır.",
      };
    default:
      return {
        ...base,
        title: "Sonsuz yavaşlama",
        text: "Genişleme hiç durmaz ama gitgide yavaşlar. Ufuk büyür, gökyüzüne yeni gökadalar eklenir.",
      };
  }
}

/** Büyük Yırtılma'nın son perdesi (Caldwell ve ark. 2003'teki sıralama) */
const RIP_STAGES: { below: number; title: string; text: string }[] = [
  {
    below: 1e-18 / SECONDS_PER_GYR,
    title: "Atomlar koptu",
    text: "Elektronlar çekirdeklerinden ayrıldı. Hiçbir kuvvet artık tutunamıyor.",
  },
  {
    below: 1800 / SECONDS_PER_GYR,
    title: "Dünya dağıldı",
    text: "Gezegenleri bir arada tutan kütleçekim artık yetmiyor.",
  },
  {
    below: 7.9e6 / SECONDS_PER_GYR,
    title: "Güneş Sistemi çözüldü",
    text: "Gezegenler yörüngelerini terk ediyor.",
  },
  {
    below: 0.06,
    title: "Samanyolu parçalandı",
    text: "Yıldızlar gökadalarından kopup tek başına kalıyor.",
  },
  {
    below: 1.4,
    title: "Kümeler dağılıyor",
    text: "Hayalet enerji yoğunlaştıkça birbirine bağlı gökadalar bile tutunamıyor.",
  },
];

export const ripStage = (remaining: number) => RIP_STAGES.find((s) => remaining < s.below) ?? null;

export interface FateText {
  title: string;
  text: string;
  tone: "push" | "pull" | "ink";
}

export function fateText(c: Cosmology): FateText {
  const today = c.events.today;
  const end = c.tEnd;
  switch (c.fate.kind) {
    case "freeze":
      return {
        title: "Büyük Donma",
        text: "Genişleme sonsuza dek hızlanır. Gökadalar birer birer ufkun ardında kaybolur.",
        tone: "push",
      };
    case "rip":
      return {
        title: "Büyük Yırtılma",
        text:
          today !== null && Number.isFinite(end)
            ? `Bugünden ${num(end - today, end - today < 10 ? 1 : 0)} milyar yıl sonra uzay, atomları bile koparacak kadar hızlı açılır.`
            : "Uzay sonunda atomları bile koparacak kadar hızlı açılır.",
        tone: "push",
      };
    case "crunch":
      return {
        title: "Büyük Çöküş",
        text:
          c.events.turnaround !== null && Number.isFinite(end)
            ? `Evren ${num(c.events.turnaround)} milyar yaşında genişlemeyi bırakır, ${num(end)} milyar yaşında kendi üstüne kapanır.`
            : "Kütleçekim eninde sonunda genişlemeyi durdurur ve evren kendi üstüne kapanır.",
        tone: "pull",
      };
    default:
      return {
        title: "Sonsuz genişleme",
        text:
          c.d.ode > 0.004
            ? "İtme zamanla söner. Evren durmadan ama gitgide daha yavaş genişler."
            : "İtme yok. Evren gitgide yavaşlayarak sonsuza dek genişler.",
        tone: "ink",
      };
  }
}
