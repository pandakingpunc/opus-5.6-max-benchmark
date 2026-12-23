import { runNBody, type NBodyConfig, type NBodyMessage } from "./pm";
import NBodyWorker from "./worker?worker&inline";

/**
 * Simülasyonu worker'da başlatır. Worker açılamıyorsa (kısıtlı iframe vb.)
 * aynı üreteci ana iş parçacığında dilim dilim çalıştırır.
 */
export function startNBody(cfg: NBodyConfig, onMessage: (m: NBodyMessage) => void): () => void {
  let stopped = false;
  let received = false;
  let worker: Worker | null = null;

  const inline = () => {
    worker?.terminate();
    worker = null;
    const it = runNBody(cfg);
    const tick = () => {
      if (stopped) return;
      const until = performance.now() + 10;
      do {
        const r = it.next();
        if (r.done) return;
        if (r.value) onMessage(r.value);
      } while (performance.now() < until);
      setTimeout(tick, 0);
    };
    tick();
  };

  try {
    worker = new NBodyWorker();
    worker.onmessage = (e: MessageEvent<NBodyMessage>) => {
      received = true;
      if (!stopped) onMessage(e.data);
    };
    worker.onerror = () => {
      if (!received && !stopped) inline();
    };
    worker.postMessage(cfg);
  } catch {
    inline();
  }

  return () => {
    stopped = true;
    worker?.terminate();
  };
}
