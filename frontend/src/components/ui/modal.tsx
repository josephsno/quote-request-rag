import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Icon } from "@/components/ui/icon";

import styles from "./modal.module.css";

/** How long the closing animation runs before onClose; the same as in modal.module.css. */
const CLOSE_MS = 180;

const FOCUSABLE = "a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled)";

interface ModalProps {
  title: string;
  description?: string;
  /**
   * True while closing by accident would lose something, such as a half-filled form. Escape
   * and a click outside then make the modal wobble instead; its own buttons still close it.
   */
  keepOpen?: boolean;
  /** Called once the modal has popped away. Stop rendering it then. */
  onClose: () => void;
  /** Gets `close`, for a Cancel button inside. */
  children: (close: () => void) => ReactNode;
}

/**
 * A window over the page that pops in and out like a bubble. Render it only while it should be
 * open. Focus starts on the first field, stays inside, and goes back to what opened it.
 */
export function Modal({ title, description, keepOpen = false, onClose, children }: ModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState<"opening" | "wobbling" | "closing" | "still">("opening");
  const closing = motion === "closing";

  const close = useCallback(() => setMotion("closing"), []);
  const dismiss = useCallback(
    () => setMotion((now) => (now === "closing" || !keepOpen ? "closing" : "wobbling")),
    [keepOpen],
  );

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(onClose, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing, onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("input, textarea") ?? panel;
    first?.focus({ preventScroll: true });

    // The page behind stays where it is. The padding fills the space its scrollbar took.
    const { overflow, paddingRight } = document.body.style;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      opener?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
      if (event.key !== "Tab" || !panelRef.current) return;
      const inside = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const edge = event.shiftKey ? inside[0] : inside.at(-1);
      const outside = !panelRef.current.contains(document.activeElement);
      if (outside || document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? inside.at(-1) : inside[0])?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dismiss]);

  return (
    <div
      className={`${styles.backdrop} ${closing ? styles.fading : ""}`}
      // Mouse down, not click: letting go outside after selecting text must not close it.
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div
        ref={panelRef}
        className={`${styles.panel} ${styles[motion]}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onAnimationEnd={(event) => {
          // Back to still, so the next wobble plays from the start.
          if (event.target === event.currentTarget && !closing) setMotion("still");
        }}
      >
        <div className={styles.head}>
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" className={styles.close} aria-label="Close" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        <div className={styles.body}>{children(close)}</div>
      </div>
    </div>
  );
}
