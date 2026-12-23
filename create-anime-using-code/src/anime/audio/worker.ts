/** Müziği arka planda besteler; ana iş parçacığı bu sırada bekleme ekranını çizer. */
import { SR } from './dsp';
import { compose } from './score';

export type ToWorker = { type: 'compose' } | { type: 'mix'; voices: boolean };
export type FromWorker = { type: 'progress'; p: number } | { type: 'wav'; wav: ArrayBuffer; voices: boolean };

let mL: Int16Array | null = null;
let mR: Int16Array | null = null;
let mV: Int16Array | null = null;

const to16 = (x: Float32Array) => {
  const o = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) o[i] = Math.max(-32767, Math.min(32767, x[i] * 32767));
  return o;
};

/** 16 bit stereo WAV: her tarayıcı çalar, istenen saniyeye anında atlanır */
function wav(voices: boolean) {
  const L = mL!;
  const R = mR!;
  const V = mV!;
  const n = L.length;
  const b = new ArrayBuffer(44 + n * 4);
  const d = new DataView(b);
  const s = (o: number, t: string) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF');
  d.setUint32(4, 36 + n * 4, true);
  s(8, 'WAVEfmt ');
  d.setUint32(16, 16, true);
  d.setUint16(20, 1, true);
  d.setUint16(22, 2, true);
  d.setUint32(24, SR, true);
  d.setUint32(28, SR * 4, true);
  d.setUint16(32, 4, true);
  d.setUint16(34, 16, true);
  s(36, 'data');
  d.setUint32(40, n * 4, true);
  const o = new Int16Array(b, 44);
  for (let i = 0; i < n; i++) {
    const v = voices ? V[i] : 0;
    o[i * 2] = Math.max(-32767, Math.min(32767, L[i] + v));
    o[i * 2 + 1] = Math.max(-32767, Math.min(32767, R[i] + v));
  }
  return b;
}

const post = (m: FromWorker, tr: Transferable[] = []) => (self as unknown as Worker).postMessage(m, tr);

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === 'compose') {
    const st = compose((p) => post({ type: 'progress', p }));
    mL = to16(st.L);
    mR = to16(st.R);
    mV = to16(st.V);
    const w = wav(true);
    post({ type: 'progress', p: 1 });
    post({ type: 'wav', wav: w, voices: true }, [w]);
  } else if (mL) {
    const w = wav(m.voices);
    post({ type: 'wav', wav: w, voices: m.voices }, [w]);
  }
};
