import { useEffect, useRef, useState } from "react";

const TICK_MS = 30;

// Off in tests (testing/setup.ts), so they see text as soon as it arrives.
let enabled = true;

/** Turns the typing effect on or off everywhere. For tests. */
export function setTypewriter(on: boolean): void {
  enabled = on;
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

/**
 * Shows `text` a few characters at a time, as if typed, catching up faster the further it
 * falls behind. For streamed text, which often arrives in bursts. `instant` shows it all at
 * once, as does a system setting to reduce motion. If `text` stops starting with what is
 * shown (it was replaced), typing starts again from nothing.
 */
export function useTypewriter(text: string, instant = false): string {
  const skip = instant || !enabled || reducedMotion();
  const [shown, setShown] = useState(skip ? text : "");
  const shownRef = useRef(shown);

  useEffect(() => {
    if (skip) return;
    const timer = setInterval(() => {
      let current = shownRef.current;
      if (!text.startsWith(current)) current = "";
      const backlog = text.length - current.length;
      if (backlog <= 0) {
        clearInterval(timer);
        return;
      }
      const next = text.slice(0, current.length + Math.max(2, Math.ceil(backlog / 12)));
      shownRef.current = next;
      setShown(next);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [text, skip]);

  return skip ? text : shown;
}
