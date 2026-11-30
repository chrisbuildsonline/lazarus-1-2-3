// Drives the floppy boot: the time since it started, in steps of BOOT_FRAME_MS, from one
// requestAnimationFrame loop. It ends itself after BOOT_TOTAL_MS; Escape ends it at once. Under reduced
// motion there is no loop: the final frame shows from the start and ends after BOOT_STATIC_MS.
import { useEffect, useRef, useState } from "react";
import { BOOT_FRAME_MS, BOOT_STATIC_MS, BOOT_TOTAL_MS } from "../model/boot.ts";

export function useBoot(reduced: boolean, onEnd: () => void): number {
  const [t, setT] = useState(() => (reduced ? BOOT_TOTAL_MS : 0));
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        end.current();
      }
    };
    window.addEventListener("keydown", key);
    if (reduced) {
      const timer = setTimeout(() => end.current(), BOOT_STATIC_MS);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("keydown", key);
      };
    }
    let frame = 0;
    let shown = -1;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= BOOT_TOTAL_MS) return end.current();
      const step = Math.floor(elapsed / BOOT_FRAME_MS) * BOOT_FRAME_MS;
      if (step !== shown) {
        shown = step;
        setT(step);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", key);
    };
  }, [reduced]);

  return t;
}
