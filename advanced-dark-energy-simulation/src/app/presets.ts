import { omegaRadiation, type CosmoParams } from "../physics/cosmology";

export interface Preset {
  id: string;
  name: string;
  note: string;
  params: CosmoParams;
}

const flat = (H0: number, Om: number, w0 = -1, wa = 0): CosmoParams => ({
  H0,
  Om,
  Ode: 1 - Om - omegaRadiation(H0),
  w0,
  wa,
});

export const PRESETS: Preset[] = [
  {
    id: "planck",
    name: "Bizim evrenimiz",
    note: "Planck 2018 ölçümleri. Boşluğun enerjisi sabit, w = −1.",
    params: flat(67.4, 0.315),
  },
  {
    id: "none",
    name: "Karanlık enerji yok",
    note: "1998 öncesinin beklentisi: yalnızca madde ve hep yavaşlayan bir genişleme.",
    params: { H0: 67.4, Om: 1 - omegaRadiation(67.4), Ode: 0, w0: -1, wa: 0 },
  },
  {
    id: "fading",
    name: "Zayıflayan enerji",
    note: "DESI 2025 verisinin işaret ettiği olasılık (w₀ ≈ −0,80, wₐ ≈ −0,72). Henüz kesinleşmedi.",
    params: flat(67.3, 0.314, -0.803, -0.72),
  },
  {
    id: "phantom",
    name: "Hayalet enerji",
    note: "w = −1,5. İtme zamanla güçlenir ve sonunda her şeyi yırtar.",
    params: flat(70, 0.3, -1.5),
  },
  {
    id: "crunch",
    name: "Çeken vakum",
    note: "Karanlık enerji negatif olsaydı genişleme durur, evren geri çökerdi.",
    params: { H0: 67.4, Om: 0.9, Ode: -0.85, w0: -1, wa: 0 },
  },
  {
    id: "bounce",
    name: "Patlamasız evren",
    note: "Çok fazla karanlık enerji: evren geçmişte hiç tek noktaya sıkışmaz, geri seker.",
    params: { H0: 67.4, Om: 0.12, Ode: 1.66, w0: -1, wa: 0 },
  },
];
