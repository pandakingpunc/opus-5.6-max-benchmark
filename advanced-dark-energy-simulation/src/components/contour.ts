/** Yürüyen kareler: düzgün ızgarada eş değer eğrisi (parçalar hâlinde) */
export function contour(
  v: ArrayLike<number>,
  nx: number,
  ny: number,
  level: number,
  X: (i: number) => number,
  Y: (j: number) => number,
): Path2D {
  const p = new Path2D();
  const lerp = (a: number, b: number) => (level - a) / (b - a);
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = v[j * nx + i];
      const b = v[j * nx + i + 1];
      const c = v[(j + 1) * nx + i + 1];
      const d = v[(j + 1) * nx + i];
      const k = (a < level ? 1 : 0) | (b < level ? 2 : 0) | (c < level ? 4 : 0) | (d < level ? 8 : 0);
      if (k === 0 || k === 15) continue;
      const pts: [number, number][] = [];
      if ((k & 1) !== ((k >> 1) & 1)) pts.push([i + lerp(a, b), j]);
      if (((k >> 1) & 1) !== ((k >> 2) & 1)) pts.push([i + 1, j + lerp(b, c)]);
      if (((k >> 2) & 1) !== ((k >> 3) & 1)) pts.push([i + lerp(d, c), j + 1]);
      if (((k >> 3) & 1) !== (k & 1)) pts.push([i, j + lerp(a, d)]);
      for (let q = 0; q + 1 < pts.length; q += 2) {
        p.moveTo(X(pts[q][0]), Y(pts[q][1]));
        p.lineTo(X(pts[q + 1][0]), Y(pts[q + 1][1]));
      }
    }
  }
  return p;
}
