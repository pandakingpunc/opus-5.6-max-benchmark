# Opus 5.6 Max Benchmark

Claude Opus 5.6 Max (Arena Web Dev) ile 23 Aralık 2026'da tek seferde üretilen iki web projesinin ham kaynak kodları ve derleme doğrulaması. Kaynak kodlara sonradan müdahale edilmedi.

## Projeler

| Klasör | Başlık | İçerik | Kod | Derleme (`vite build`) |
|---|---|---|---|---|
| [`advanced-dark-energy-simulation/`](advanced-dark-energy-simulation/) | **Karanlık Enerji: Evrenin Kaderi Simülasyonu** | WebGL2 + 3D N-body Particle-Mesh (RFFT3) kozmoloji simülasyonu, 6 hazır senaryo (Planck 2018, DESI 2025, Big Rip/Crunch/Bounce), 1.590 gerçek süpernova olabilirlik analizi, evrenin kaderi haritası ve Web Audio sentez (Türkçe) | 35 dosya · 6.183 satır | Başarılı (`dist/index.html`, 476,5 KB) |
| [`create-anime-using-code/`](create-anime-using-code/) | **Son Yıldız · bir İstanbul masalı** | Tamamen kodla çizilen, animasyonlanan ve DSP müzik/ses sentezlenen 4 dk 19 sn'lik kısa anime (37 plan, 9 bölüm, 45 Türkçe replik + dudak senkronizasyonu, `mediabunny` video dışa aktarma) | 27 dosya · 9.706 satır | Başarılı (`dist/index.html`, 823,3 KB) |

## Yerelde Çalıştırmak

Her iki proje de kendi içinde bağımsız bir Vite + React 19 + Tailwind CSS v4 + TypeScript uygulamasıdır (`vite-plugin-singlefile` ile tek HTML dosyasına derlenir):

```bash
cd advanced-dark-energy-simulation
npm ci
npm run dev
# veya tek HTML derlemesi için:
npm run build
```

Aynı adımlar `create-anime-using-code/` klasörü için de geçerlidir.

## Notlar

- **Kaynak kodlara dokunulmadı:** İki klasör de indirilen orijinal zip arşivlerinden olduğu gibi çıkarıldı ve `npm ci && npm run build` ile hatasız derlendiği doğrulandı.
- **Repoda olmayan dosyalar:** Modelin kendi önizleme/QA çıktıları (`.qa/`, `.preview/`, toplam ~26,2 MB) ve derleme klasörleri (`node_modules/`, `dist/`) boyut nedeniyle `.gitignore` kapsamındadır.

## Lisans ve Atıf

Bu depodaki kodlar **MIT Lisansı** ile yayınlanmıştır ([`LICENSE`](LICENSE)). Atıf bilgileri [`CITATION.cff`](CITATION.cff) dosyasındadır.

- **Yazar:** Mustafa Karatüm ([ORCID: 0009-0006-7053-2872](https://orcid.org/0009-0006-7053-2872))

---

**English, short:** Raw benchmark outputs generated with Claude Opus 5.6 Max (Arena Web Dev) on 23 December 2026: a WebGL2/3D N-body dark energy cosmology simulator (*Karanlık Enerji*, 35 files / 6,183 LOC) and a 4m19s procedurally drawn and scored animated short (*Son Yıldız*, 27 files / 9,706 LOC). Both build cleanly via `npm ci && npm run build`. Licensed under MIT.
