import { useEffect, useRef, useState } from "react";

export function usePrefersReducedMotion(): boolean {
  const query = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" && window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return !!reduced;
}

/** Counts from the previous value to `value` (ease-out cubic). Jumps straight there under reduced motion. */
export function useCountUp(value: number, duration = 650): number {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduced || !Number.isFinite(value)) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(a + (value - a) * e);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, duration, reduced]);
  return shown;
}

/**
 * Arms the checkbox stamp. Ticks are saved to the server first, so the box
 * becomes checked a moment after the click, often while disabled and without
 * focus. Marking the box the hunter touched lets CSS play the stamp when it
 * actually turns checked, and never on page load.
 */
export function installCheckboxStamp(): void {
  if (typeof document === "undefined") return;
  document.addEventListener(
    "change",
    (event) => {
      const el = event.target;
      if (el instanceof HTMLInputElement && el.type === "checkbox") el.dataset.stamp = "armed";
    },
    true
  );
  document.addEventListener(
    "animationend",
    (event) => {
      const el = event.target;
      if (event.animationName === "stamp-ring" && el instanceof HTMLInputElement) delete el.dataset.stamp;
    },
    true
  );
}
