import { runNBody, type NBodyConfig } from "./pm";

const post = self as unknown as { postMessage(m: unknown, transfer?: Transferable[]): void };

self.onmessage = (e: MessageEvent<NBodyConfig>) => {
  for (const m of runNBody(e.data)) {
    if (!m) continue;
    if (m.type === "done") post.postMessage(m);
    else post.postMessage(m, [m.data.buffer as ArrayBuffer]);
  }
};
