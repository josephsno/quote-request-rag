import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import styles from "./hover-card.module.css";

/** Long enough that moving the mouse across a list doesn't flash a card for every row. */
export const OPEN_DELAY_MS = 250;
/** Long enough to move from the trigger onto the card. */
const CLOSE_DELAY_MS = 120;
/** Space between the card and its trigger, and between the card and the window's edge. */
const GAP = 8;

interface HoverCardProps {
  /** Shown in the card. Text only: it can't be reached with the keyboard. */
  content: ReactNode;
  /** What to hover, or to reach with Tab. */
  children: ReactNode;
}

/**
 * Shows more about something while the mouse rests on it, or it has keyboard focus. Escape or
 * scrolling hides it. Touch screens have no hover, so nothing there may be only in the card.
 */
export function HoverCard({ content, children }: HoverCardProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();

  function change(next: boolean, delay: number) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), delay);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  // Under the trigger, or above it when there's no room; never past the window's edges.
  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !cardRef.current) return;
    const trigger = triggerRef.current.getBoundingClientRect();
    const card = cardRef.current;
    const { offsetWidth: width, offsetHeight: height } = card;
    const above = trigger.bottom + GAP + height > window.innerHeight && trigger.top > height + GAP;
    const left = Math.min(trigger.left, window.innerWidth - width - GAP);
    card.style.left = `${Math.max(GAP, left)}px`;
    card.style.top = `${above ? trigger.top - height - GAP : trigger.bottom + GAP}px`;
    card.style.transformOrigin = above ? "24px 100%" : "24px 0";
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const hide = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", hide, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", hide, true);
    };
  }, [open]);

  return (
    <div
      ref={triggerRef}
      aria-describedby={open ? id : undefined}
      // The card is a React child, so moving the mouse onto it doesn't count as leaving.
      onPointerEnter={(event) => event.pointerType !== "touch" && change(true, OPEN_DELAY_MS)}
      onPointerLeave={() => change(false, CLOSE_DELAY_MS)}
      onFocus={() => change(true, OPEN_DELAY_MS)}
      onBlur={() => change(false, 0)}
    >
      {children}
      {open &&
        // In the body, so a scrolling table can't cut it off.
        createPortal(
          <div ref={cardRef} id={id} role="tooltip" className={styles.card}>
            {content}
          </div>,
          document.body,
        )}
    </div>
  );
}
