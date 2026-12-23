/** Süpernovalarla kozmoloji: uzaklık modülü, tam kovaryanslı χ² ve güven bölgeleri. */
import { deDensity, densitiesOf, omegaRadiation, type Densities } from "./cosmology";
import { PANTHEON_PLUS } from "./supernova-data";
import { SN_C0, SN_D, SN_F, SN_NODE_RANGE, SN_REF_OM } from "./supernova-likelihood";

export const SN_COUNT = PANTHEON_PLUS.length / 3;

const [LN_Z0, LN_Z1, K] = SN_NODE_RANGE;
const NODE_Z = Array.from({ length: K }, (_, k) => Math.exp(LN_Z0 + ((LN_Z1 - LN_Z0) * k) / (K - 1)));

/**
 * Verilen kırmızıya kaymalar için 5·log10(d_L) (sabit terim hariç).
 * İntegral ln(1+z) üzerinde, düğümler arasında Simpson ile alınır.
 */
class DistanceGrid {
  private readonly y3: Float64Array;
  private readonly y4: Float64Array;
  private readonly y2: Float64Array;
  private readonly de: Float64Array;
  private readonly weight: Float64Array;
  private readonly offset: Int32Array;
  private readonly tmp: Float64Array;

  constructor(
    private readonly z: number[],
    w0: number,
    wa: number,
  ) {
    const y: number[] = [];
    const w: number[] = [];
    const off = [0];
    let x0 = 0;
    for (const zz of z) {
      const x1 = Math.log(1 + zz);
      const m = Math.max(1, Math.ceil((x1 - x0) / 0.035));
      const h = (x1 - x0) / m;
      for (let i = 0; i < m; i++) {
        for (const [u, c] of [
          [0, 1],
          [0.5, 4],
          [1, 1],
        ]) {
          y.push(Math.exp(x0 + (i + u) * h));
          w.push((c * h) / 6);
        }
      }
      off.push(y.length);
      x0 = x1;
    }
    const n = y.length;
    this.y2 = new Float64Array(n);
    this.y3 = new Float64Array(n);
    this.y4 = new Float64Array(n);
    this.de = new Float64Array(n);
    this.weight = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const s = y[i];
      // dr = dz/E = y dlny / E; y, ağırlığa katılır
      this.weight[i] = w[i] * s;
      this.y2[i] = s * s;
      this.y3[i] = s * s * s;
      this.y4[i] = s * s * s * s;
      this.de[i] = deDensity(1 / s, w0, wa);
    }
    this.offset = Int32Array.from(off);
    this.tmp = new Float64Array(z.length);
  }

  /** Sonuç paylaşılan arabelleğe yazılır; geçersiz evrende null */
  modulus(or: number, om: number, ok: number, ode: number): Float64Array | null {
    const { y2, y3, y4, de, weight, offset, z, tmp } = this;
    const k = Math.sqrt(Math.abs(ok));
    let r = 0;
    for (let j = 0; j < z.length; j++) {
      for (let i = offset[j]; i < offset[j + 1]; i++) {
        const e2 = or * y4[i] + om * y3[i] + ok * y2[i] + ode * de[i];
        if (!(e2 > 1e-6)) return null;
        r += weight[i] / Math.sqrt(e2);
      }
      const s = k < 1e-3 ? r : ok > 0 ? Math.sinh(k * r) / k : Math.sin(k * r) / k;
      if (!(s > 0)) return null;
      tmp[j] = 5 * Math.log10((1 + z[j]) * s);
    }
    return tmp;
  }
}

const OR = omegaRadiation(67.4);
const lambdaNodes = new DistanceGrid(NODE_Z, -1, 0);
const REF = Float64Array.from(lambdaNodes.modulus(OR, SN_REF_OM, 0, 1 - SN_REF_OM - OR)!);

// χ²(Δ) = C0 - 2 Δ·D + ΔᵀFΔ; ortak mutlak parlaklık M analitik olarak ayıklanır
const FULL = new Float64Array(K * K);
for (let i = 0, p = 0; i < K; i++)
  for (let j = 0; j <= i; j++, p++) {
    FULL[i * K + j] = SN_F[p];
    FULL[j * K + i] = SN_F[p];
  }
const ROW = new Float64Array(K);
let UFU = 0;
let UD = 0;
for (let i = 0; i < K; i++) {
  for (let j = 0; j < K; j++) ROW[i] += FULL[i * K + j];
  UFU += ROW[i];
  UD += SN_D[i];
}

function chi2Of(grid: DistanceGrid, or: number, om: number, ok: number, ode: number): number {
  const m = grid.modulus(or, om, ok, ode);
  if (!m) return Infinity;
  let quad = 0;
  let lin = 0;
  let cross = 0;
  for (let i = 0; i < K; i++) {
    const di = m[i] - REF[i];
    let s = 0;
    for (let j = 0; j < i; j++) s += FULL[i * K + j] * (m[j] - REF[j]);
    quad += di * (2 * s + FULL[i * K + i] * di);
    lin += di * SN_D[i];
    cross += ROW[i] * di;
  }
  const g = UD - cross;
  return SN_C0 - 2 * lin + quad - (g * g) / UFU;
}

export function chi2(d: Densities): number {
  const grid = d.w0 === -1 && d.wa === 0 ? lambdaNodes : new DistanceGrid(NODE_Z, d.w0, d.wa);
  return chi2Of(grid, d.or, d.om, d.ok, d.ode);
}

// ------------------------------------------------------------------ grafik verisi

export interface SnPoint {
  z: number;
  /** Karanlık enerjisiz beklentiye göre fark (kadir); + daha sönük */
  dm: number;
  err: number;
}

/** Karşılaştırma çizgisi: karanlık enerjisiz, düz evren */
const flatNone = densitiesOf({ H0: 67.4, Om: 1 - OR, Ode: 0, w0: -1, wa: 0 });
const flatRef = densitiesOf({ H0: 67.4, Om: SN_REF_OM, Ode: 1 - SN_REF_OM - OR, w0: -1, wa: 0 });

export const SN_POINTS: SnPoint[] = (() => {
  const z: number[] = [];
  for (let i = 0; i < PANTHEON_PLUS.length; i += 3) z.push(PANTHEON_PLUS[i] / 1e5);
  const grid = new DistanceGrid(z, -1, 0);
  const ref = Float64Array.from(grid.modulus(flatRef.or, flatRef.om, flatRef.ok, flatRef.ode)!);
  const none = Float64Array.from(grid.modulus(flatNone.or, flatNone.om, flatNone.ok, flatNone.ode)!);
  let sw = 0;
  let sr = 0;
  z.forEach((_, i) => {
    const e = PANTHEON_PLUS[3 * i + 2] / 1e3;
    sw += 1 / (e * e);
    sr += (PANTHEON_PLUS[3 * i + 1] / 1e3 - ref[i]) / (e * e);
  });
  const offset = sr / sw;
  return z.map((zz, i) => ({
    z: zz,
    dm: PANTHEON_PLUS[3 * i + 1] / 1e3 - offset - none[i],
    err: PANTHEON_PLUS[3 * i + 2] / 1e3,
  }));
})();

/** Göze kolaylık için gruplanmış noktalar (köşegen hatalarla ağırlıklı) */
export const SN_BINS: SnPoint[] = (() => {
  const n = 16;
  const lo = Math.log(0.0101);
  const hi = Math.log(1.5);
  const acc = Array.from({ length: n }, () => ({ w: 0, d: 0, z: 0, n: 0 }));
  for (const s of SN_POINTS) {
    const b = Math.floor(((Math.log(s.z) - lo) / (hi - lo)) * n);
    if (b < 0 || b >= n) continue;
    const w = 1 / (s.err * s.err);
    acc[b].w += w;
    acc[b].d += w * s.dm;
    acc[b].z += w * Math.log(s.z);
    acc[b].n++;
  }
  return acc.filter((b) => b.n > 2).map((b) => ({ z: Math.exp(b.z / b.w), dm: b.d / b.w, err: 1 / Math.sqrt(b.w) }));
})();

/** Modelin karanlık enerjisiz evrene göre farkı; en yakın süpernovalarda sıfıra çapalı */
export function residualCurve(d: Densities, zs: number[]): number[] | null {
  const m = new DistanceGrid(zs, d.w0, d.wa).modulus(d.or, d.om, d.ok, d.ode);
  if (!m) return null;
  const model = Float64Array.from(m);
  const none = new DistanceGrid(zs, -1, 0).modulus(flatNone.or, flatNone.om, flatNone.ok, flatNone.ode)!;
  const anchor = model[0] - none[0];
  return zs.map((_, i) => model[i] - none[i] - anchor);
}

/** Yalnız süpernovalara göre en iyi düz evren (w verili) */
export function bestFlat(w0 = -1, wa = 0) {
  const grid = new DistanceGrid(NODE_Z, w0, wa);
  let best = { Om: 0.33, chi2: Infinity };
  let lo = 0.03;
  let hi = 0.9;
  for (let pass = 0; pass < 5; pass++) {
    const step = (hi - lo) / 16;
    for (let i = 0; i <= 16; i++) {
      const Om = lo + i * step;
      const c = chi2Of(grid, OR, Om, 0, 1 - Om - OR);
      if (c < best.chi2) best = { Om, chi2: c };
    }
    lo = Math.max(0.01, best.Om - 1.2 * step);
    hi = best.Om + 1.2 * step;
  }
  return best;
}

export interface ChiGrid {
  nx: number;
  ny: number;
  min: number;
  at: [number, number];
  v: Float64Array;
}

/** Ωm–ΩΛ düzleminde χ² haritası */
export function chiGrid(
  x0: number,
  x1: number,
  nx: number,
  y0: number,
  y1: number,
  ny: number,
  w0: number,
  wa: number,
): ChiGrid {
  const grid = new DistanceGrid(NODE_Z, w0, wa);
  const v = new Float64Array(nx * ny);
  let min = Infinity;
  let at: [number, number] = [0, 0];
  for (let j = 0; j < ny; j++) {
    const Ode = y0 + ((y1 - y0) * j) / (ny - 1);
    for (let i = 0; i < nx; i++) {
      const Om = x0 + ((x1 - x0) * i) / (nx - 1);
      const c = Math.min(chi2Of(grid, OR, Om, 1 - Om - Ode - OR, Ode), 1e6);
      v[j * nx + i] = c;
      if (c < min) {
        min = c;
        at = [Om, Ode];
      }
    }
  }
  return { nx, ny, min, at, v };
}
