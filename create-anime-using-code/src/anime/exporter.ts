/** Filmi tarayıcının içinde gerçek bir MP4 dosyasına kodlar (WebCodecs). */
import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
} from 'mediabunny';
import { SR } from './audio/dsp';
import { getLayerScale, makeCanvas, setLayerScale } from './core';
import { renderFrame } from './film';
import { DURATION } from './script';

const FPS = 24;
export const canExport = () => typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined';

export interface ExportOpt {
  height: 720 | 1080;
  subs: boolean;
  wav: ArrayBuffer | null;
  signal: AbortSignal;
  onProgress: (p: number, leftSec: number | null) => void;
  /** yalnız sınama için: ilk n saniye */
  limit?: number;
}

export async function exportFilm(o: ExportOpt): Promise<Blob> {
  const h = o.height;
  const w = (h * 16) / 9;
  const bitrate = h === 1080 ? 9_000_000 : 5_000_000;
  const vc = await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: w, height: h, bitrate });
  if (!vc) throw new Error('Bu tarayıcı bu çözünürlükte video kodlayamıyor.');
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const target = new BufferTarget();
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const video = new CanvasSource(canvas, { codec: vc, bitrate, keyFrameInterval: 2 });
  out.addVideoTrack(video, { frameRate: FPS });

  const end = Math.min(DURATION, o.limit ?? DURATION);
  let audio: AudioBufferSource | null = null;
  if (o.wav) {
    const ac = await getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000, bitrate: 160_000 });
    if (ac) {
      audio = new AudioBufferSource({ codec: ac, bitrate: 160_000 });
      out.addAudioTrack(audio);
    }
  }
  await out.start();

  // 32 kHz bestenin 48 kHz'e taşınmış, parça parça beslenen hâli
  const pcm = o.wav ? new Int16Array(o.wav, 44) : null;
  let fed = 0;
  const feedAudio = async (until: number) => {
    if (!audio || !pcm) return;
    while (fed < until && fed < end) {
      const len = Math.min(4, end - fed);
      const n = Math.round(len * SR);
      const src = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: SR });
      const i0 = Math.round(fed * SR);
      for (const c of [0, 1]) {
        const d = src.getChannelData(c);
        for (let i = 0; i < n; i++) d[i] = (pcm[(i0 + i) * 2 + c] ?? 0) / 32768;
      }
      await audio.add(to48(src, pcm, i0));
      fed += len;
    }
  };

  const keep = getLayerScale();
  const total = Math.floor(end * FPS);
  const t0 = performance.now();
  try {
    for (let f = 0; f < total; f++) {
      if (o.signal.aborted) throw new DOMException('İptal edildi', 'AbortError');
      const t = f / FPS;
      if (f % FPS === 0) await feedAudio(t + 2);
      renderFrame(canvas, ctx, t, { subs: o.subs });
      await video.add(t, 1 / FPS);
      if (f % 6 === 0) {
        const el = (performance.now() - t0) / 1000;
        o.onProgress(f / total, f > 48 ? (el / f) * (total - f) : null);
        await new Promise((r) => setTimeout(r));
      }
    }
    await feedAudio(end);
    await out.finalize();
  } catch (e) {
    await out.cancel().catch(() => {});
    throw e;
  } finally {
    setLayerScale(keep);
  }
  o.onProgress(1, 0);
  return new Blob([target.buffer!], { type: 'video/mp4' });
}

/** Parça sınırlarında tıkırtı olmasın diye komşu örneklerle doğrusal yeniden örnekleme */
function to48(src: AudioBuffer, pcm: Int16Array, i0: number) {
  const r = 48000 / SR;
  const n = Math.round(src.length * r);
  const out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: 48000 });
  for (const c of [0, 1]) {
    const a = src.getChannelData(c);
    const b = out.getChannelData(c);
    const at = (i: number) => {
      if (i >= 0 && i < a.length) return a[i];
      const k = (i0 + i) * 2 + c;
      return k >= 0 && k < pcm.length ? pcm[k] / 32768 : 0;
    };
    for (let i = 0; i < n; i++) {
      const x = i / r;
      const j = Math.floor(x);
      const u = x - j;
      // Catmull-Rom: doğrusaldan belirgin biçimde temiz
      const p0 = at(j - 1);
      const p1 = at(j);
      const p2 = at(j + 1);
      const p3 = at(j + 2);
      b[i] = 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);
    }
  }
  return out;
}
