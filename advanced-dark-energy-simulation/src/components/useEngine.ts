import { useEffect, useRef, useSyncExternalStore } from "react";
import { engine, type FrameInfo, type UiState } from "../app/engine";

export function useEngine<T>(select: (s: UiState) => T): T {
  return useSyncExternalStore(engine.subscribe, () => select(engine.getState()));
}

/** Her karede çağrılır; React'i yeniden çizdirmeden DOM'a yazmak için */
export function useFrame(cb: (f: FrameInfo) => void) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  });
  useEffect(() => engine.onFrame((f) => ref.current(f)), []);
}
