/**
 * Parçacık-ağ (particle-mesh) N-cisim simülasyonu.
 *
 * Zaman değişkeni kozmik zaman değil, doğrusal büyüme çarpanı D'dir. Karanlık
 * madde yörüngeleri D cinsinden yazıldığında kozmolojiden neredeyse bağımsızdır;
 * bu yüzden evren TEK KEZ hesaplanır, karanlık enerjiyi değiştirdiğinizde yalnızca
 * t → D(t) eşlemesi değişir ve kozmik ağ anında doğru anına gider.
 *
 * İntegratör: BullFrog (Rampf, List & Hahn 2024). DKD kurbağa sıçraması;
 * katsayıları her adımda 2. mertebe Lagrange pertürbasyon kuramını birebir verir.
 */
import { RFFT3 } from "./rfft3";

export interface NBodyConfig {
  /** Ağ ve parçacık çözünürlüğü (her eksende) */
  mesh: number;
  /** Kutu kenarı, Mpc/h */
  box: number;
  seed: number;
  dMax: number;
  steps: number;
  /** Kaç adımda bir anlık görüntü */
  every: number;
  galaxies: number;
  /** ΛCDM'de bugünkü D; σ8 normalizasyonu için */
  dToday: number;
}

export type NBodyMessage =
  | { type: "galaxies"; data: Float32Array }
  | {
      type: "snapshot";
      index: number;
      D: number;
      /** Yer değiştirme ölçeği, kutu birimi: ψ = (data/127) · scale */
      scale: number;
      data: Int8Array;
      focus: [number, number, number];
    }
  | { type: "done"; ms: number };

export const LOG_DENSITY_RANGE = 4;

function mulberry32(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Eisenstein & Hu (1998) salınımsız aktarım fonksiyonu; k: h/Mpc */
function transfer(k: number) {
  const h = 0.674;
  const Om = 0.315;
  const wm = Om * h * h;
  const wb = 0.0224;
  const fb = wb / wm;
  const s = (44.5 * Math.log(9.83 / wm)) / Math.sqrt(1 + 10 * Math.pow(wb, 0.75));
  const alpha = 1 - 0.328 * Math.log(431 * wm) * fb + 0.38 * Math.log(22.3 * wm) * fb * fb;
  const gamma = Om * h * (alpha + (1 - alpha) / (1 + Math.pow(0.43 * k * h * s, 4)));
  const q = (k * Math.pow(2.7255 / 2.7, 2)) / gamma;
  const L = Math.log(2 * Math.E + 1.8 * q);
  return L / (L + (14.2 + 731 / (1 + 62.5 * q)) * q * q);
}

/** D = 1'de σ8 = sigma8 olacak biçimde normalize edilmiş P(k) */
function powerSpectrum(sigma8: number) {
  const ns = 0.965;
  const raw = (k: number) => Math.pow(k, ns) * transfer(k) ** 2;
  let sum = 0;
  const dl = 0.02;
  for (let l = Math.log(1e-4); l < Math.log(30); l += dl) {
    const k = Math.exp(l);
    const x = 8 * k;
    const W = (3 * (Math.sin(x) - x * Math.cos(x))) / (x * x * x);
    sum += k * k * k * raw(k) * W * W * dl;
  }
  const A = (sigma8 * sigma8) / (sum / (2 * Math.PI * Math.PI));
  return (k: number) => A * raw(k);
}

export function* runNBody(cfg: NBodyConfig): Generator<NBodyMessage | null> {
  const started = Date.now();
  const n = cfg.mesh;
  const mask = n - 1;
  const N = n * n * n;
  const nx = n / 2 + 1;
  const fft = new RFFT3(n);
  const re = new Float32Array(n * n * nx);
  const im = new Float32Array(n * n * nx);
  const mesh = new Float32Array(N);

  // ---------------------------------------------------------------- başlangıç
  const rnd = mulberry32(cfg.seed);
  for (let i = 0; i < N; i += 2) {
    let u: number;
    let v: number;
    let s: number;
    do {
      u = rnd() * 2 - 1;
      v = rnd() * 2 - 1;
      s = u * u + v * v;
    } while (s >= 1 || s === 0);
    const f = Math.sqrt((-2 * Math.log(s)) / s);
    mesh[i] = u * f;
    mesh[i + 1] = v * f;
  }
  yield null;
  fft.forward(mesh, re, im);
  yield null;

  const kf = (2 * Math.PI) / n;
  const wave = new Float64Array(n);
  for (let i = 0; i < n; i++) wave[i] = (i <= n / 2 ? i : i - n) * kf;
  const toPhysical = n / cfg.box; // hücre⁻¹ → h/Mpc
  const P = powerSpectrum(0.811 / cfg.dToday);
  const amp = Math.sqrt(N / cfg.box ** 3);
  // P(k) tablo: log aralıklı arama pahalı değil ama 1M kez pow istemeyiz
  const table = new Float64Array(4096);
  const kMax = Math.sqrt(3) * Math.PI;
  for (let i = 1; i < 4096; i++) table[i] = amp * Math.sqrt(P(((i * kMax) / 4095) * toPhysical));

  const dRe = new Float32Array(re.length);
  const dIm = new Float32Array(im.length);
  for (let z = 0, o = 0; z < n; z++) {
    for (let y = 0; y < n; y++) {
      const kyz = wave[z] * wave[z] + wave[y] * wave[y];
      for (let x = 0; x < nx; x++, o++) {
        const kk = Math.sqrt(kyz + wave[x] * wave[x]);
        const T = table[Math.round((kk / kMax) * 4095)];
        dRe[o] = re[o] * T;
        dIm[o] = im[o] * T;
      }
    }
  }
  yield null;

  // Zel'dovich yer değiştirme alanı: ψ = i k/k² δ (D = 1'de)
  const vel = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  for (let axis = 0; axis < 3; axis++) {
    for (let z = 0, o = 0; z < n; z++) {
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < nx; x++, o++) {
          const k2 = wave[x] * wave[x] + wave[y] * wave[y] + wave[z] * wave[z];
          const idx = axis === 0 ? x : axis === 1 ? y : z;
          const k = idx === n / 2 ? 0 : wave[idx];
          const f = k2 > 0 ? k / k2 : 0;
          re[o] = -dIm[o] * f;
          im[o] = dRe[o] * f;
        }
      }
    }
    fft.inverse(re, im, vel[axis]);
    yield null;
  }
  const [vx, vy, vz] = vel;

  /** Gauss yumuşatılmış doğrusal yoğunluk (R: hücre) */
  const smoothed = (R: number) => {
    for (let z = 0, o = 0; z < n; z++) {
      for (let y = 0; y < n; y++) {
        const kyz = wave[z] * wave[z] + wave[y] * wave[y];
        for (let x = 0; x < nx; x++, o++) {
          const g = Math.exp(-0.5 * R * R * (kyz + wave[x] * wave[x]));
          re[o] = dRe[o] * g;
          im[o] = dIm[o] * g;
        }
      }
    }
    fft.inverse(re, im, mesh);
  };

  // En büyük küme: 5 Mpc/h ölçekte en yüksek tepe. Kamera onu izler.
  const cell = cfg.box / n;
  smoothed(5 / cell);
  let peak = 0;
  for (let i = 1; i < N; i++) if (mesh[i] > mesh[peak]) peak = i;
  const px = peak & mask;
  const py = ((peak / n) | 0) & mask;
  const pz = (peak / (n * n)) | 0;
  const core: number[] = [];
  const Rc = Math.max(2, Math.round(5 / cell));
  for (let z = -Rc; z <= Rc; z++)
    for (let y = -Rc; y <= Rc; y++)
      for (let x = -Rc; x <= Rc; x++)
        if (x * x + y * y + z * z <= Rc * Rc) core.push(x, y, z);
  yield null;

  // Gökada adayları: doğrusal alanın yüksek tepeleri (tepe kuramı)
  smoothed(1.7 / cell);
  {
    let v2 = 0;
    for (let i = 0; i < N; i += 7) v2 += mesh[i] * mesh[i];
    const sigma = Math.sqrt(v2 / (N / 7));
    const score = new Float32Array(N);
    for (let i = 0; i < N; i++) score[i] = mesh[i] / sigma - 0.55 * Math.log(-Math.log(rnd() * 0.999999 + 5e-7));
    const sample = new Float32Array(Math.floor(N / 8));
    for (let i = 0; i < sample.length; i++) sample[i] = score[i * 8];
    sample.sort();
    const cut = sample[Math.max(0, Math.floor(sample.length * (1 - cfg.galaxies / N)) - 1)];
    const out: number[] = [];
    for (let i = 0; i < N && out.length < cfg.galaxies * 4; i++) {
      if (score[i] < cut) continue;
      const x = i & mask;
      const y = ((i / n) | 0) & mask;
      const z = (i / (n * n)) | 0;
      out.push((x + rnd()) / n, (y + rnd()) / n, (z + rnd()) / n, Math.max(0.2, mesh[i]));
    }
    yield { type: "galaxies", data: Float32Array.from(out) };
  }

  // ---------------------------------------------------------------- parçacıklar
  const X = new Float32Array(N);
  const Y = new Float32Array(N);
  const Z = new Float32Array(N);
  for (let z = 0, i = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++, i++) {
        X[i] = x + 0.5;
        Y[i] = y + 0.5;
        Z[i] = z + 0.5;
      }
  const field = new Float32Array(4 * N); // (gx, gy, gz, 1+δ)
  const logRho = new Float32Array(N);
  const phi = new Float32Array(N);

  // Green fonksiyonu: -1/k², CIC penceresi geri alınmış
  const green = new Float32Array(re.length);
  const sinc2 = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const h = wave[i] / 2;
    sinc2[i] = h === 0 ? 1 : (Math.sin(h) / h) ** 2;
  }
  for (let z = 0, o = 0; z < n; z++)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < nx; x++, o++) {
        const k2 = wave[x] * wave[x] + wave[y] * wave[y] + wave[z] * wave[z];
        const W = sinc2[x] * sinc2[y] * sinc2[z];
        green[o] = k2 > 0 ? -1 / k2 / (W * W) / (1 + Math.pow(k2 / 7.5, 3)) : 0;
      }

  const snapshot = (index: number, D: number): NBodyMessage => {
    let max = 1e-6;
    for (let z = 0, i = 0; z < n; z++)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++, i++) {
          const a = Math.abs(X[i] - x - 0.5);
          const b = Math.abs(Y[i] - y - 0.5);
          const c = Math.abs(Z[i] - z - 0.5);
          if (a > max) max = a;
          if (b > max) max = b;
          if (c > max) max = c;
        }
    const data = new Int8Array(4 * N);
    const f = 127 / max;
    const g = 127 / LOG_DENSITY_RANGE;
    for (let z = 0, i = 0; z < n; z++)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++, i++) {
          const o = 4 * i;
          data[o] = Math.round((X[i] - x - 0.5) * f);
          data[o + 1] = Math.round((Y[i] - y - 0.5) * f);
          data[o + 2] = Math.round((Z[i] - z - 0.5) * f);
          const l = logRho[i] * g;
          data[o + 3] = l > 127 ? 127 : l < -127 ? -127 : Math.round(l);
        }
    let fx = 0;
    let fy = 0;
    let fz = 0;
    const cnt = core.length / 3;
    for (let c = 0; c < core.length; c += 3) {
      const x = px + core[c];
      const y = py + core[c + 1];
      const z = pz + core[c + 2];
      const i = (((z & mask) * n + (y & mask)) * n + (x & mask)) | 0;
      fx += X[i] - (x & mask) + x;
      fy += Y[i] - (y & mask) + y;
      fz += Z[i] - (z & mask) + z;
    }
    return {
      type: "snapshot",
      index,
      D,
      scale: max / n,
      data,
      focus: [fx / cnt / n, fy / cnt / n, fz / cnt / n],
    };
  };

  yield snapshot(0, 0);

  const dD = cfg.dMax / cfg.steps;
  const E = (D: number) => (-3 / 7) * D * D;
  const Ep = (D: number) => (-6 / 7) * D;

  for (let step = 0; step < cfg.steps; step++) {
    const D0 = step * dD;
    const D1 = D0 + dD;
    const Dm = D0 + 0.5 * dD;
    const F = (E(D0) + Ep(D0) * 0.5 * dD) / Dm - Dm;
    const alpha = (Ep(D1) - F) / (Ep(D0) - F);
    const beta = (1 - alpha) / Dm;
    const half = 0.5 * dD;

    // Yarım sürüklenme + yoğunluğu ağa dağıt (CIC)
    mesh.fill(0);
    for (let i = 0; i < N; i++) {
      const x = (X[i] += vx[i] * half) - 0.5;
      const y = (Y[i] += vy[i] * half) - 0.5;
      const z = (Z[i] += vz[i] * half) - 0.5;
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const iz = Math.floor(z);
      const fx = x - ix;
      const fy = y - iy;
      const fz = z - iz;
      const gx = 1 - fx;
      const gy = 1 - fy;
      const gz = 1 - fz;
      const x0 = ix & mask;
      const x1 = (ix + 1) & mask;
      const y0 = (iy & mask) * n;
      const y1 = ((iy + 1) & mask) * n;
      const z0 = (iz & mask) * n * n;
      const z1 = ((iz + 1) & mask) * n * n;
      const a = gy * gz;
      const b = fy * gz;
      const c = gy * fz;
      const d = fy * fz;
      mesh[z0 + y0 + x0] += gx * a;
      mesh[z0 + y0 + x1] += fx * a;
      mesh[z0 + y1 + x0] += gx * b;
      mesh[z0 + y1 + x1] += fx * b;
      mesh[z1 + y0 + x0] += gx * c;
      mesh[z1 + y0 + x1] += fx * c;
      mesh[z1 + y1 + x0] += gx * d;
      mesh[z1 + y1 + x1] += fx * d;
    }
    yield null;

    // Poisson: ∇²φ = δ
    fft.forward(mesh, re, im);
    for (let o = 0; o < re.length; o++) {
      re[o] *= green[o];
      im[o] *= green[o];
    }
    yield null;
    fft.inverse(re, im, phi);
    yield null;

    // g = -∇φ, dördüncü mertebe sonlu fark
    const c1 = 2 / 3;
    const c2 = 1 / 12;
    for (let z = 0, i = 0; z < n; z++) {
      const zp = ((z + 1) & mask) * n * n;
      const zm = ((z - 1) & mask) * n * n;
      const zpp = ((z + 2) & mask) * n * n;
      const zmm = ((z - 2) & mask) * n * n;
      const zz = z * n * n;
      for (let y = 0; y < n; y++) {
        const yp = ((y + 1) & mask) * n;
        const ym = ((y - 1) & mask) * n;
        const ypp = ((y + 2) & mask) * n;
        const ymm = ((y - 2) & mask) * n;
        const yy = y * n;
        for (let x = 0; x < n; x++, i++) {
          const o = 4 * i;
          const r = zz + yy;
          field[o] =
            c2 * (phi[r + ((x + 2) & mask)] - phi[r + ((x - 2) & mask)]) -
            c1 * (phi[r + ((x + 1) & mask)] - phi[r + ((x - 1) & mask)]);
          field[o + 1] = c2 * (phi[zz + ypp + x] - phi[zz + ymm + x]) - c1 * (phi[zz + yp + x] - phi[zz + ym + x]);
          field[o + 2] = c2 * (phi[zpp + yy + x] - phi[zmm + yy + x]) - c1 * (phi[zp + yy + x] - phi[zm + yy + x]);
          field[o + 3] = mesh[i];
        }
      }
    }
    yield null;

    // Tekme + ikinci yarım sürüklenme
    const snap = (step + 1) % cfg.every === 0;
    for (let i = 0; i < N; i++) {
      const x = X[i] - 0.5;
      const y = Y[i] - 0.5;
      const z = Z[i] - 0.5;
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const iz = Math.floor(z);
      const fx = x - ix;
      const fy = y - iy;
      const fz = z - iz;
      const gx = 1 - fx;
      const gy = 1 - fy;
      const gz = 1 - fz;
      const x0 = ix & mask;
      const x1 = (ix + 1) & mask;
      const y0 = (iy & mask) * n;
      const y1 = ((iy + 1) & mask) * n;
      const z0 = (iz & mask) * n * n;
      const z1 = ((iz + 1) & mask) * n * n;
      const a = gy * gz;
      const b = fy * gz;
      const c = gy * fz;
      const d = fy * fz;
      const w0 = gx * a;
      const w1 = fx * a;
      const w2 = gx * b;
      const w3 = fx * b;
      const w4 = gx * c;
      const w5 = fx * c;
      const w6 = gx * d;
      const w7 = fx * d;
      const o0 = 4 * (z0 + y0 + x0);
      const o1 = 4 * (z0 + y0 + x1);
      const o2 = 4 * (z0 + y1 + x0);
      const o3 = 4 * (z0 + y1 + x1);
      const o4 = 4 * (z1 + y0 + x0);
      const o5 = 4 * (z1 + y0 + x1);
      const o6 = 4 * (z1 + y1 + x0);
      const o7 = 4 * (z1 + y1 + x1);
      const ax =
        field[o0] * w0 + field[o1] * w1 + field[o2] * w2 + field[o3] * w3 +
        field[o4] * w4 + field[o5] * w5 + field[o6] * w6 + field[o7] * w7;
      const ay =
        field[o0 + 1] * w0 + field[o1 + 1] * w1 + field[o2 + 1] * w2 + field[o3 + 1] * w3 +
        field[o4 + 1] * w4 + field[o5 + 1] * w5 + field[o6 + 1] * w6 + field[o7 + 1] * w7;
      const az =
        field[o0 + 2] * w0 + field[o1 + 2] * w1 + field[o2 + 2] * w2 + field[o3 + 2] * w3 +
        field[o4 + 2] * w4 + field[o5 + 2] * w5 + field[o6 + 2] * w6 + field[o7 + 2] * w7;
      X[i] += (vx[i] = alpha * vx[i] + beta * ax) * half;
      Y[i] += (vy[i] = alpha * vy[i] + beta * ay) * half;
      Z[i] += (vz[i] = alpha * vz[i] + beta * az) * half;
      if (snap) {
        const r =
          field[o0 + 3] * w0 + field[o1 + 3] * w1 + field[o2 + 3] * w2 + field[o3 + 3] * w3 +
          field[o4 + 3] * w4 + field[o5 + 3] * w5 + field[o6 + 3] * w6 + field[o7 + 3] * w7;
        logRho[i] = Math.log10(Math.max(r, 1e-3));
      }
    }
    yield null;
    if (snap) {
      yield snapshot((step + 1) / cfg.every, D1);
    }
  }
  yield { type: "done", ms: Date.now() - started };
}
