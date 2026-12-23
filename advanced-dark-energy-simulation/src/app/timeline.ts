/**
 * Zaman ekseni üç parçalıdır:
 *   ilk 300 milyon yıl  → logaritmik
 *   0,3 – 40 milyar yıl → doğrusal (a(t) eğrisinin bükülmesi burada dürüstçe okunur)
 *   40 – 200 milyar yıl → logaritmik
 */
export const T_START = 1.2e-5;
export const T_LIN0 = 0.3;
export const T_LIN1 = 40;
export const T_LAST = 200;
export const X_LIN0 = 0.075;
export const X_LIN1 = 0.86;

export function xOfT(t: number): number {
  if (t <= T_LIN0) {
    const u = Math.log(Math.max(t, T_START) / T_START) / Math.log(T_LIN0 / T_START);
    return u * X_LIN0;
  }
  if (t <= T_LIN1) return X_LIN0 + ((t - T_LIN0) / (T_LIN1 - T_LIN0)) * (X_LIN1 - X_LIN0);
  const u = Math.log(t / T_LIN1) / Math.log(T_LAST / T_LIN1);
  return Math.min(1, X_LIN1 + u * (1 - X_LIN1));
}

export function tOfX(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  if (c <= X_LIN0) return T_START * Math.exp((c / X_LIN0) * Math.log(T_LIN0 / T_START));
  if (c <= X_LIN1) return T_LIN0 + ((c - X_LIN0) / (X_LIN1 - X_LIN0)) * (T_LIN1 - T_LIN0);
  return T_LIN1 * Math.exp(((c - X_LIN1) / (1 - X_LIN1)) * Math.log(T_LAST / T_LIN1));
}
