import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-8">
    <h3 className="display text-xl leading-tight">{title}</h3>
    <div className="mt-2 space-y-3 text-base leading-relaxed text-ink-2">{children}</div>
  </section>
);

const Source = ({ href, children }: { href: string; children: ReactNode }) => (
  <li>
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
    >
      {children}
    </a>
  </li>
);

const KEYS: [string, string][] = [
  ["Boşluk", "oynat, duraklat"],
  ["← →", "zamanda ilerle, geri git"],
  ["K", "karanlık enerjisiz evrenle karşılaştır"],
  ["G", "genişlemeyi gizle, göster"],
  ["N", "negatif cam plaka"],
  ["H", "arayüzü gizle, göster"],
];

export function InfoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="sheet scroll m-auto max-h-[86dvh] w-[min(680px,calc(100vw-24px))] overflow-y-auto border border-line p-0"
      aria-labelledby="info-title"
    >
      <div className="p-6 pb-10 sm:p-10">
        <div className="flex items-start justify-between gap-6">
          <h2 id="info-title" className="display text-3xl leading-none">
            Nasıl çalışıyor?
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="-mt-2 -mr-2 flex size-11 items-center justify-center text-ink-2 hover:text-ink"
            aria-label="Kapat"
          >
            <CloseIcon />
          </button>
        </div>

        <Section title="Renkler ne anlatıyor?">
          <p>
            Karanlık enerji uzayın her noktasında aynı yoğunluktadır, madde ise topaklanır. Bu yüzden her noktada bir
            güç dengesi vardır. <span className="font-medium text-pull">Mavi</span> yerlerde maddenin çekimi,{" "}
            <span className="font-medium text-push">kızıl</span> yerlerde karanlık enerjinin itmesi üstündür. Renk, her
            parçacıkta ρ<sub>madde</sub> ile |1+3w|·ρ<sub>karanlık</sub> karşılaştırılarak hesaplanır.
          </p>
          <p>
            Erken evren bütünüyle mavidir. Önce boşluklar kızarır, sonra iplikler. Uzak gelecekte kızıl bir denizde
            yalnızca mavi adacıklar kalır.
          </p>
        </Section>

        <Section title="Ne hesaplanıyor?">
          <p>
            Kozmik ağ çizim değil. Yaklaşık iki milyon karanlık madde parçacığının (telefonda daha az) kütleçekim altındaki
            hareketi, sayfa açıldığında cihazınızda hesaplanır. Başlangıçtaki dalgalanmalar Planck uydusunun ölçtüğü güç
            tayfından gelir.
          </p>
          <p>
            Genişleme, Friedmann denklemlerinin adım adım çözümüdür. Karanlık enerjiyi değiştirdiğinizde yaş, büyüme
            hızı, olay ufku ve kader yeniden bulunur. Evrenin yaşı 13,8 milyar yıl, hızlanmanın başlangıcı 7,7 milyar
            yıl olarak buradan çıkar; hiçbiri elle yazılmadı.
          </p>
          <p>
            Haritadaki kehribar çizgiler, 1.590 gerçek süpernova ölçümünün izin verdiği bölgedir (%68, %95 ve %99,7).
          </p>
        </Section>

        <Section title="Nerede basitleştirdik?">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Küre evrenin sınırı değil, izlediğimiz yaklaşık 900 milyon ışık yıllık parçadır. Büyük Patlama bir noktada
              değil, her yerde oldu.
            </li>
            <li>Gökadalar görülebilsin diye gerçek boylarından büyük çizildi. Gaz ve yıldız fiziği simüle edilmiyor.</li>
            <li>
              Simülasyonun en ince ayrıntısı yaklaşık 7,5 milyon ışık yılıdır. Uzak gelecekte yalnızca merkezdeki küme
              gerçek boyunda kalır, ötekiler uzayla birlikte biraz şişer.
            </li>
            <li>
              Karanlık enerjisiz ikiz evren, aynı başlangıçtan ve aynı maddeyle yola çıkar; bugün 13,8 milyar yaşında %14
              daha küçük olurdu.
            </li>
            <li>
              Zamanla değişen w için kullanılan formül yalnızca gözlenen döneme uydurulmuştur. Uzak geleceğe uzatılması
              bir varsayımdır.
            </li>
          </ul>
        </Section>

        <Section title="Karanlık enerji zayıflıyor mu?">
          <p>
            DESI'nin 2025 haritası, arka plan ışıması ve yeniden kalibre edilen DES süpernovalarıyla birleştirildiğinde
            w₀ = −0,803 ± 0,054 ve wₐ = −0,72 ± 0,21 veriyor. Bu, sabit bir karanlık enerjiden 3,2σ sapma demek. Çalışmanın
            kendi ifadesiyle kanıt henüz zayıf. “Zayıflayan enerji” evreni bu değerleri kullanır.
          </p>
        </Section>

        <Section title="Kaynaklar">
          <ul className="space-y-1.5">
            <Source href="https://arxiv.org/abs/1807.06209">Planck 2018, kozmolojik parametreler</Source>
            <Source href="https://arxiv.org/abs/2202.04077">Pantheon+ süpernova çözümlemesi</Source>
            <Source href="https://arxiv.org/abs/2511.07517">DES-Dovekie ve değişen karanlık enerji</Source>
            <Source href="https://arxiv.org/abs/astro-ph/0302506">Hayalet enerji ve Büyük Yırtılma (Caldwell ve ark.)</Source>
            <Source href="https://arxiv.org/abs/1111.3944">Karanlık maddenin faz uzayı yaprağı (Abel ve ark.)</Source>
          </ul>
        </Section>

        <section className="mt-8 hidden sm:block">
          <h3 className="display text-xl leading-tight">Klavye</h3>
          <dl className="mt-3 grid grid-cols-[88px_1fr] gap-y-1.5 text-base text-ink-2">
            {KEYS.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="font-medium text-ink">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </dialog>
  );
}
