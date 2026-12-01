// Counts the shown figure from its last value to a new one with tickAt (one rAF loop, ended on
// unmount). Under reduced motion, or the first time, the figure is shown at once.
import { useEffect, useRef, useState } from "react";
import { tickAt, TICK_MS } from "../model/ticker.ts";

export function useTicker(target: number, from: number, reduced: boolean): number {
  const [shown, setShown] = useState(reduced ? target : from);
  const done = useRef(false);
  useEffect(() => {
    if (reduced || done.current) {
      setShown(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const v = tickAt(from, target, now - start);
      setShown(v);
      if (now - start < TICK_MS) frame = requestAnimationFrame(tick);
      else done.current = true;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, from, reduced]);
  return shown;
}
