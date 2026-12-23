/**
 * Gerçel 3B hızlı Fourier dönüşümü (n = 2^k).
 *
 * Kelebekler "satır demetleri" üzerinde çalışır: iç döngü her zaman bellekte
 * bitişik ilerler, böylece JIT'in ürettiği kod önbellek dostu kalır.
 * Spektrum düzeni: [z][y][x], x = 0 … n/2.
 */
export class RFFT3 {
  readonly n: number;
  readonly nx: number;
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private readonly rev: Uint16Array;
  private readonly bufRe: Float32Array;
  private readonly bufIm: Float32Array;

  constructor(n: number) {
    this.n = n;
    this.nx = n / 2 + 1;
    this.cos = new Float64Array(n);
    this.sin = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / n);
      this.sin[i] = Math.sin((2 * Math.PI * i) / n);
    }
    this.rev = new Uint16Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      this.rev[i] = r;
    }
    this.bufRe = new Float32Array((n * n) / 2);
    this.bufIm = new Float32Array((n * n) / 2);
  }

  /** n satırlık, her biri `count` uzunluğunda demete yerinde FFT */
  private rows(re: Float32Array, im: Float32Array, base: number, stride: number, count: number, sign: number) {
    const { n, cos, sin, rev } = this;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        let p = base + i * stride;
        let q = base + j * stride;
        for (let x = 0; x < count; x++, p++, q++) {
          const r = re[p];
          re[p] = re[q];
          re[q] = r;
          const s = im[p];
          im[p] = im[q];
          im[q] = s;
        }
      }
    }
    let half = 1;
    // Tek sayıda aşama varsa ilkini 2'lik yap
    if (Math.log2(n) % 2 === 1) {
      for (let i = 0; i < n; i += 2) {
        let p = base + i * stride;
        let q = p + stride;
        for (let x = 0; x < count; x++, p++, q++) {
          const tr = re[q];
          const ti = im[q];
          re[q] = re[p] - tr;
          im[q] = im[p] - ti;
          re[p] += tr;
          im[p] += ti;
        }
      }
      half = 2;
    }
    // İki 2'lik aşamayı tek geçişte birleştir (radix-2²)
    while (half < n) {
      const s1 = n / (2 * half);
      const s2 = n / (4 * half);
      const hs = half * stride;
      for (let i = 0; i < n; i += 4 * half) {
        for (let j = 0; j < half; j++) {
          const w1r = cos[j * s1];
          const w1i = sign * sin[j * s1];
          const w2r = cos[j * s2];
          const w2i = sign * sin[j * s2];
          let p0 = base + (i + j) * stride;
          let p1 = p0 + hs;
          let p2 = p1 + hs;
          let p3 = p2 + hs;
          for (let x = 0; x < count; x++, p0++, p1++, p2++, p3++) {
            const a1r = re[p1];
            const a1i = im[p1];
            const a3r = re[p3];
            const a3i = im[p3];
            const t1r = a1r * w1r - a1i * w1i;
            const t1i = a1r * w1i + a1i * w1r;
            const t3r = a3r * w1r - a3i * w1i;
            const t3i = a3r * w1i + a3i * w1r;
            const a0r = re[p0];
            const a0i = im[p0];
            const a2r = re[p2];
            const a2i = im[p2];
            const b0r = a0r + t1r;
            const b0i = a0i + t1i;
            const b1r = a0r - t1r;
            const b1i = a0i - t1i;
            const b2r = a2r + t3r;
            const b2i = a2i + t3i;
            const b3r = a2r - t3r;
            const b3i = a2i - t3i;
            const u2r = b2r * w2r - b2i * w2i;
            const u2i = b2r * w2i + b2i * w2r;
            // W^(j+half) = W^j · (±i)
            const v3r = b3r * w2r - b3i * w2i;
            const v3i = b3r * w2i + b3i * w2r;
            const u3r = -sign * v3i;
            const u3i = sign * v3r;
            re[p0] = b0r + u2r;
            im[p0] = b0i + u2i;
            re[p2] = b0r - u2r;
            im[p2] = b0i - u2i;
            re[p1] = b1r + u3r;
            im[p1] = b1i + u3i;
            re[p3] = b1r - u3r;
            im[p3] = b1i - u3i;
          }
        }
      }
      half *= 4;
    }
  }

  forward(src: Float32Array, re: Float32Array, im: Float32Array) {
    const { n, nx, bufRe, bufIm } = this;
    const m = n / 2;
    for (let z = 0; z < n; z++) {
      const plane = z * n * n;
      for (let p = 0; p < m; p++) {
        const r0 = plane + 2 * p * n;
        const r1 = r0 + n;
        for (let x = 0, b = p; x < n; x++, b += m) {
          bufRe[b] = src[r0 + x];
          bufIm[b] = src[r1 + x];
        }
      }
      this.rows(bufRe, bufIm, 0, m, m, -1);
      const out = z * n * nx;
      for (let p = 0; p < m; p++) {
        const o0 = out + 2 * p * nx;
        const o1 = o0 + nx;
        for (let k = 0; k < nx; k++) {
          const b = k * m + p;
          const c = ((n - k) & (n - 1)) * m + p;
          const zr = bufRe[b];
          const zi = bufIm[b];
          const yr = bufRe[c];
          const yi = bufIm[c];
          re[o0 + k] = 0.5 * (zr + yr);
          im[o0 + k] = 0.5 * (zi - yi);
          re[o1 + k] = 0.5 * (zi + yi);
          im[o1 + k] = 0.5 * (yr - zr);
        }
      }
      this.rows(re, im, out, nx, nx, -1);
    }
    for (let y = 0; y < n; y++) this.rows(re, im, y * nx, n * nx, nx, -1);
  }

  /** re/im üzerine yazar */
  inverse(re: Float32Array, im: Float32Array, dst: Float32Array) {
    const { n, nx, bufRe, bufIm } = this;
    const m = n / 2;
    const norm = 1 / (n * n * n);
    for (let y = 0; y < n; y++) this.rows(re, im, y * nx, n * nx, nx, 1);
    for (let z = 0; z < n; z++) {
      const inp = z * n * nx;
      this.rows(re, im, inp, nx, nx, 1);
      for (let p = 0; p < m; p++) {
        const o0 = inp + 2 * p * nx;
        const o1 = o0 + nx;
        for (let k = 0; k < nx; k++) {
          const ar = re[o0 + k];
          const ai = im[o0 + k];
          const br = re[o1 + k];
          const bi = im[o1 + k];
          const b = k * m + p;
          bufRe[b] = ar - bi;
          bufIm[b] = ai + br;
          if (k > 0 && k < m) {
            const c = (n - k) * m + p;
            bufRe[c] = ar + bi;
            bufIm[c] = br - ai;
          }
        }
      }
      this.rows(bufRe, bufIm, 0, m, m, 1);
      const plane = z * n * n;
      for (let p = 0; p < m; p++) {
        const r0 = plane + 2 * p * n;
        const r1 = r0 + n;
        for (let x = 0, b = p; x < n; x++, b += m) {
          dst[r0 + x] = bufRe[b] * norm;
          dst[r1 + x] = bufIm[b] * norm;
        }
      }
    }
  }
}
